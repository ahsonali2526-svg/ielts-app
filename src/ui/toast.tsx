import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { cx } from '@/lib/cx';
import { Button, IconButton } from './Button';
import { ConfirmDialog, type ConfirmOptions } from './Dialog';
import { useIsMobile, useReducedMotion } from './hooks';
import { renderIcon, type IconProp } from './internal';

/* ------------------------------------------------------------------ toast store (module-level, framework-free) */

export type ToastKind = 'success' | 'info' | 'error' | 'custom';

export interface ToastOptions {
  /** Reuse an id to update a toast in place instead of stacking a new one. */
  id?: string;
  /** Second line under the title. */
  description?: ReactNode;
  /** Milliseconds before auto-dismiss. `0` or `Infinity` keeps it until dismissed. */
  duration?: number;
  icon?: IconProp;
  /** One inline action, e.g. Undo. The toast closes after it runs. */
  action?: { label: string; onClick: () => void };
}

export interface ToastRenderApi {
  id: string;
  dismiss: () => void;
}

export interface ToastRecord {
  id: string;
  kind: ToastKind;
  title?: ReactNode;
  description?: ReactNode;
  icon?: IconProp;
  action?: { label: string; onClick: () => void };
  duration: number;
  render?: (api: ToastRenderApi) => ReactNode;
}

const DEFAULT_DURATION: Record<ToastKind, number> = { success: 4000, info: 4500, error: 7000, custom: 5000 };
const MAX_TOASTS = 4;

let toasts: readonly ToastRecord[] = [];
let counter = 0;
const listeners = new Set<() => void>();
const timers = new Map<string, { handle: ReturnType<typeof setTimeout> | null; remaining: number; startedAt: number }>();

function emit() {
  for (const listener of listeners) listener();
}

function clearTimer(id: string) {
  const timer = timers.get(id);
  if (timer?.handle) clearTimeout(timer.handle);
  timers.delete(id);
}

function dismiss(id?: string) {
  if (id === undefined) {
    for (const item of toasts) clearTimer(item.id);
    if (toasts.length === 0) return;
    toasts = [];
  } else {
    clearTimer(id);
    if (!toasts.some((item) => item.id === id)) return;
    toasts = toasts.filter((item) => item.id !== id);
  }
  emit();
}

function push(record: Omit<ToastRecord, 'id'> & { id?: string }): string {
  counter += 1;
  const id = record.id ?? `toast-${counter}`;
  const next: ToastRecord = { ...record, id };
  toasts = toasts.some((item) => item.id === id) ? toasts.map((item) => (item.id === id ? next : item)) : [...toasts, next];
  while (toasts.length > MAX_TOASTS) {
    const oldest = toasts[0];
    if (!oldest) break;
    clearTimer(oldest.id);
    toasts = toasts.slice(1);
  }
  clearTimer(id);
  if (Number.isFinite(next.duration) && next.duration > 0) {
    timers.set(id, { handle: setTimeout(() => dismiss(id), next.duration), remaining: next.duration, startedAt: Date.now() });
  }
  emit();
  ensureHost();
  return id;
}

/** Hold a toast open (pointer over it, or focus inside). */
function pause(id: string) {
  const timer = timers.get(id);
  if (!timer || timer.handle === null) return;
  clearTimeout(timer.handle);
  timer.handle = null;
  timer.remaining = Math.max(0, timer.remaining - (Date.now() - timer.startedAt));
}

function resume(id: string) {
  const timer = timers.get(id);
  if (!timer || timer.handle !== null) return;
  timer.startedAt = Date.now();
  // Never vanish the instant the pointer leaves.
  timer.remaining = Math.max(timer.remaining, 1200);
  timer.handle = setTimeout(() => dismiss(id), timer.remaining);
}

function make(kind: Exclude<ToastKind, 'custom'>) {
  return (title: ReactNode, options: ToastOptions = {}): string =>
    push({ kind, title, id: options.id, description: options.description, icon: options.icon, action: options.action, duration: options.duration ?? DEFAULT_DURATION[kind] });
}

export interface ToastApi {
  /** Neutral message (same as `toast.info`). Returns the toast id. */
  (title: ReactNode, options?: ToastOptions): string;
  success: (title: ReactNode, options?: ToastOptions) => string;
  info: (title: ReactNode, options?: ToastOptions) => string;
  error: (title: ReactNode, options?: ToastOptions) => string;
  /** Your own content with no built-in chrome: a node, or a function that receives `{ id, dismiss }`. */
  custom: (content: ReactNode | ((api: ToastRenderApi) => ReactNode), options?: Pick<ToastOptions, 'id' | 'duration'>) => string;
  /** Close one toast, or all of them when no id is given. */
  dismiss: (id?: string) => void;
}

/** Fire a toast from anywhere (components, stores, plain functions). Needs no provider: see `<Toaster />`. */
export const toast: ToastApi = Object.assign(make('info'), {
  success: make('success'),
  info: make('info'),
  error: make('error'),
  custom: (content: ReactNode | ((api: ToastRenderApi) => ReactNode), options: Pick<ToastOptions, 'id' | 'duration'> = {}) =>
    push({ kind: 'custom', id: options.id, duration: options.duration ?? DEFAULT_DURATION.custom, render: typeof content === 'function' ? content : () => content }),
  dismiss,
});

/** Read-only view of the store, for tests and custom hosts. */
export const toastStore = {
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot: (): readonly ToastRecord[] => toasts,
  pause,
  resume,
};

/* ------------------------------------------------------------------ confirm queue */

interface ConfirmRequest {
  key: number;
  options: ConfirmOptions;
  resolve: (confirmed: boolean) => void;
}

let confirmQueue: readonly ConfirmRequest[] = [];
const confirmListeners = new Set<() => void>();

function subscribeConfirm(listener: () => void): () => void {
  confirmListeners.add(listener);
  return () => {
    confirmListeners.delete(listener);
  };
}

function settleConfirm(key: number, confirmed: boolean) {
  const request = confirmQueue.find((item) => item.key === key);
  if (!request) return;
  confirmQueue = confirmQueue.filter((item) => item.key !== key);
  request.resolve(confirmed);
  for (const listener of confirmListeners) listener();
}

/**
 * Ask a yes or no question in a dialog: `if (await askConfirm({ title: 'Leave the test?', tone: 'danger' })) ...`.
 * Resolves `true` on confirm and `false` on cancel, Esc or backdrop click. Never use `window.confirm`.
 */
export function askConfirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    counter += 1;
    confirmQueue = [...confirmQueue, { key: counter, options, resolve }];
    for (const listener of confirmListeners) listener();
    ensureHost();
  });
}

/** Hook form of `askConfirm`, for components: `const confirm = useConfirm()`. */
export function useConfirm(): (options: ConfirmOptions) => Promise<boolean> {
  return askConfirm;
}

/* ------------------------------------------------------------------ host election
   Several <Toaster />s may be mounted (app shell, a dev gallery, the automatic fallback). Exactly one draws. */

interface Host {
  id: symbol;
  auto: boolean;
}

let hosts: readonly Host[] = [];
const hostListeners = new Set<() => void>();
let autoRoot: Root | null = null;

function subscribeHosts(listener: () => void): () => void {
  hostListeners.add(listener);
  return () => {
    hostListeners.delete(listener);
  };
}

function primaryHost(): symbol | null {
  return (hosts.find((host) => !host.auto) ?? hosts[0])?.id ?? null;
}

function setHosts(next: readonly Host[]) {
  hosts = next;
  for (const listener of hostListeners) listener();
}

/** If nobody mounted a <Toaster />, mount one ourselves so toasts and confirms always appear. */
function ensureHost() {
  if (hosts.length > 0 || autoRoot || typeof document === 'undefined') return;
  if (import.meta.env.MODE === 'test') return;
  try {
    const container = document.createElement('div');
    container.setAttribute('data-c9-toaster', '');
    document.body.appendChild(container);
    autoRoot = createRoot(container);
    autoRoot.render(<ToasterHost auto />);
  } catch {
    autoRoot = null;
  }
}

/* ------------------------------------------------------------------ UI */

const KIND_STYLE: Record<Exclude<ToastKind, 'custom'>, { icon: IconProp; bubble: string }> = {
  success: { icon: CircleCheck, bubble: 'bg-good-soft text-good-ink' },
  info: { icon: Info, bubble: 'bg-info-soft text-info-ink' },
  error: { icon: CircleAlert, bubble: 'bg-bad-soft text-bad-ink' },
};

function ToastCard({ record, fromTop, reduce }: { record: ToastRecord; fromTop: boolean; reduce: boolean }) {
  const close = () => dismiss(record.id);
  const onDragEnd = (_event: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 80 || Math.abs(info.velocity.x) > 600) close();
  };
  const offset = fromTop ? -18 : 18;
  return (
    <motion.li
      layout={!reduce}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: offset, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, transition: { duration: 0.16 } }}
      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 34 }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      onDragEnd={onDragEnd}
      onPointerEnter={() => pause(record.id)}
      onPointerLeave={() => resume(record.id)}
      onFocus={() => pause(record.id)}
      onBlur={() => resume(record.id)}
      role={record.kind === 'error' ? 'alert' : undefined}
      data-toast={record.kind}
      className="pointer-events-auto w-full max-w-sm touch-pan-y list-none"
    >
      {record.render ? (
        record.render({ id: record.id, dismiss: close })
      ) : (
        <div className="flex items-start gap-3 rounded-2xl border border-line/70 bg-surface p-3 text-ink shadow-raised">
          <span className={cx('grid size-9 shrink-0 place-items-center rounded-xl [&>svg]:size-5', KIND_STYLE[record.kind === 'custom' ? 'info' : record.kind].bubble)}>
            {renderIcon(record.icon ?? KIND_STYLE[record.kind === 'custom' ? 'info' : record.kind].icon)}
          </span>
          <div className="min-w-0 flex-1 py-0.5">
            <p className="text-[0.9375rem] font-bold leading-snug">{record.title}</p>
            {record.description ? <p className="mt-0.5 text-sm leading-snug text-muted">{record.description}</p> : null}
            {record.action ? (
              <Button
                size="sm"
                variant="soft"
                className="mt-2"
                onClick={() => {
                  record.action?.onClick();
                  close();
                }}
              >
                {record.action.label}
              </Button>
            ) : null}
          </div>
          <IconButton label="Dismiss" icon={X} size="sm" tooltip={false} onClick={close} className="-mr-1 -mt-1 text-faint hover:text-ink" />
        </div>
      )}
    </motion.li>
  );
}

function ConfirmHost() {
  const queue = useSyncExternalStore(subscribeConfirm, () => confirmQueue, () => confirmQueue);
  const current = queue[0];
  // Keep the last question on screen while the dialog animates out.
  const [last, setLast] = useState<ConfirmRequest | null>(null);
  if (current && current !== last) setLast(current);
  const shown = current ?? last;
  if (!shown) return null;
  return <ConfirmDialog {...shown.options} open={current !== undefined} onConfirm={() => settleConfirm(shown.key, true)} onCancel={() => settleConfirm(shown.key, false)} />;
}

function ToasterHost({ auto }: { auto: boolean }) {
  const [id] = useState(() => Symbol('toaster'));
  const primary = useSyncExternalStore(subscribeHosts, primaryHost, () => null);
  const items = useSyncExternalStore(toastStore.subscribe, toastStore.getSnapshot, toastStore.getSnapshot);
  const mobile = useIsMobile();
  const reduce = useReducedMotion();

  useEffect(() => {
    setHosts([...hosts, { id, auto }]);
    return () => setHosts(hosts.filter((host) => host.id !== id));
  }, [id, auto]);

  if (primary !== id || typeof document === 'undefined') return null;
  return createPortal(
    <>
      <section
        aria-label="Notifications"
        aria-live="polite"
        aria-relevant="additions text"
        className={cx(
          'pointer-events-none fixed z-[80] flex gap-2.5',
          mobile ? 'inset-x-0 top-0 flex-col-reverse items-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))]' : 'bottom-0 right-0 w-[26rem] flex-col items-end p-6',
        )}
      >
        <ol className="contents">
          <AnimatePresence initial={false}>
            {items.map((record) => (
              <ToastCard key={record.id} record={record} fromTop={mobile} reduce={reduce} />
            ))}
          </AnimatePresence>
        </ol>
      </section>
      <ConfirmHost />
    </>,
    document.body,
  );
}

/**
 * Draws toasts and `askConfirm()` dialogs. Mount once near the app root. If it is never mounted the kit mounts a
 * fallback on first use, and extra copies are harmless: only one ever draws.
 */
export function Toaster() {
  return <ToasterHost auto={false} />;
}
