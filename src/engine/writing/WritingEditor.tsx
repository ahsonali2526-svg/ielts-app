/**
 * Distraction-free answer box for Writing practice and mock tests: auto-growing textarea, live word count with a
 * ring towards the minimum, paragraph count, an optional countdown, autosaved drafts, copy and clear.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArchiveRestore, Check, CloudCheck, Copy, Eraser, LoaderCircle, Pause, Play, RotateCcw, SpellCheck } from 'lucide-react';
import { play } from '@/lib/sound';
import { Button, IconButton, ProgressRing, Switch, TimerPill, cx, toast, useConfirm, useCountdown, useIsMobile } from '@/ui';
import { paragraphSpans, wordCount } from './text';
import { bottomBarHeight, copyText, useDraft, useKeyboardInset, type SaveState } from './editorHooks';

export interface WritingEditorProps {
  value: string;
  onChange: (text: string) => void;
  /** Official minimum for the task: 150 or 250. */
  minWords: number;
  /** Adds a countdown (start, pause, a warning at five minutes left). */
  targetMinutes?: number;
  /** Autosave key for `useProgress.saveDraft`, e.g. "writing/t2-education-1". Drafts are restored on mount. */
  storageKey?: string;
  placeholder?: string;
  /** Exam conditions: spellcheck, autocorrect and autocapitalise off (as on the real computer test). */
  examMode?: boolean;
  /** Called once when the countdown reaches zero. */
  onTimeUp?: () => void;
  readOnly?: boolean;
  /** Accessible name of the text box. Default "Your answer". */
  label?: string;
  autoFocus?: boolean;
  className?: string;
}

/** Visual only: announcing "Saving" / "Saved" after every pause in typing would flood a screen reader. */
function SaveBadge({ state, enabled }: { state: SaveState; enabled: boolean }) {
  if (!enabled || state === 'idle') return null;
  const map = {
    saving: { icon: <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />, text: 'Saving' },
    saved: { icon: <CloudCheck aria-hidden="true" className="size-3.5" />, text: 'Saved' },
    restored: { icon: <ArchiveRestore aria-hidden="true" className="size-3.5" />, text: 'Draft restored' },
  } as const;
  const item = map[state];
  return (
    <span title={item.text} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-muted">
      {item.icon}
      <span className="max-sm:sr-only">{item.text}</span>
    </span>
  );
}

export function WritingEditor({
  value, onChange, minWords, targetMinutes, storageKey, placeholder = 'Start writing here…', examMode = false, onTimeUp,
  readOnly = false, label = 'Your answer', autoFocus = false, className,
}: WritingEditorProps) {
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [barHeight, setBarHeight] = useState(0);
  const hintId = useId();
  const [spell, setSpell] = useState(false);
  const [focused, setFocused] = useState(false);
  const isMobile = useIsMobile();
  const keyboard = useKeyboardInset();
  const confirm = useConfirm();
  const { state: saveState } = useDraft(storageKey, value, onChange);

  const words = useMemo(() => wordCount(value), [value]);
  const paragraphs = useMemo(() => paragraphSpans(value).length, [value]);
  const goal = Math.max(1, Math.round(minWords) || 1);
  const reached = words >= goal;
  const missing = Math.max(0, goal - words);

  // Screen readers hear milestones (draft restored, minimum reached), never every keystroke's count.
  const [milestone, setMilestone] = useState('');
  const wasReached = useRef(reached);
  useEffect(() => {
    if (reached && !wasReached.current) setMilestone(`Minimum reached: ${words} words.`);
    wasReached.current = reached;
  }, [reached, words]);

  /* ---- countdown */
  const total = targetMinutes && targetMinutes > 0 ? Math.round(targetMinutes * 60) : 0;
  const warned = useRef(false);
  const timer = useCountdown(total, {
    onDone: () => {
      toast.info('Time is up', {
        description: examMode ? `Stop writing now, as in the real test.${storageKey ? ' Your draft is saved.' : ''}` : 'Finish your sentence, then check your work.',
      });
      play('complete');
      onTimeUp?.();
    },
  });
  const { reset: resetTimer } = timer;
  const firstTotal = useRef(total);
  useEffect(() => {
    // useCountdown keeps its first total: start again when the task length changes.
    if (firstTotal.current === total) return;
    firstTotal.current = total;
    warned.current = false;
    resetTimer(total);
  }, [total, resetTimer]);
  useEffect(() => {
    if (!total || warned.current || !timer.running || total <= 300 || timer.seconds > 300) return;
    warned.current = true;
    toast.info('5 minutes left', { description: 'Leave a minute or two to check your writing.' });
    play('tick');
  }, [timer.seconds, timer.running, total]);

  /* ---- auto-grow */
  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);

  const spellOn = !examMode && spell;

  async function handleCopy() {
    const ok = await copyText(value);
    if (ok) toast.success('Copied to the clipboard');
    else toast.error('Copying is blocked here', { description: 'Select the text and copy it with your keyboard instead.' });
  }

  async function handleClear() {
    const yes = await confirm({
      title: 'Clear your writing?',
      message: 'This removes the text and its saved draft. You cannot undo it.',
      confirmLabel: 'Clear',
      tone: 'danger',
      icon: Eraser,
    });
    if (yes) {
      onChange('');
      areaRef.current?.focus();
    }
  }

  // Phones: the footer only sticks while typing, so it never sits under the app's bottom tab bar.
  const sticky = !isMobile || focused;
  const status = reached ? (words > goal * 1.5 ? 'Plenty: time to check' : 'Minimum reached') : `${missing} to go`;

  return (
    <div
      ref={rootRef}
      className={cx(
        'relative rounded-3xl border border-line/80 bg-surface shadow-card transition-[border-color,box-shadow] duration-200',
        'focus-within:border-skill/50 focus-within:shadow-[0_0_0_4px_color-mix(in_oklab,var(--skill)_16%,transparent),var(--sh-card)]',
        className,
      )}
    >
      <div className="flex min-h-14 flex-wrap items-center gap-2 border-b border-line/80 px-4 py-2.5 sm:px-6">
        {total > 0 ? (
          <>
            <TimerPill seconds={timer.seconds} total={total} warnAt={total > 600 ? 300 : Math.round(total / 5)} size="sm" />
            {timer.done ? null : timer.running ? (
              <Button size="sm" variant="ghost" icon={Pause} onClick={timer.pause}>Pause</Button>
            ) : (
              <Button size="sm" variant="soft" icon={Play} onClick={timer.start}>{timer.seconds < total ? 'Resume' : 'Start timer'}</Button>
            )}
            {timer.seconds < total ? <IconButton label="Reset timer" icon={RotateCcw} size="sm" onClick={() => { warned.current = false; timer.reset(); }} /> : null}
          </>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {examMode ? (
            <span className="text-xs font-semibold text-muted">No spellcheck<span className="max-sm:hidden">, like the real test</span></span>
          ) : (
            <Switch size="sm" checked={spell} onChange={setSpell} label={<span className="inline-flex items-center gap-1.5 text-sm"><SpellCheck aria-hidden="true" className="size-4 text-muted" /><span className="max-sm:sr-only">Spellcheck</span></span>} />
          )}
        </div>
      </div>

      <textarea
        ref={areaRef}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          if (total > 0 && !timer.running && !timer.done && timer.seconds === total && e.target.value.trim()) timer.start();
        }}
        onFocus={() => {
          setFocused(true);
          setBarHeight(bottomBarHeight(rootRef.current));
        }}
        onBlur={() => setFocused(false)}
        readOnly={readOnly}
        autoFocus={autoFocus}
        aria-label={label}
        aria-describedby={hintId}
        placeholder={placeholder}
        spellCheck={spellOn}
        autoCorrect={spellOn ? 'on' : 'off'}
        autoCapitalize={examMode ? 'off' : 'sentences'}
        autoComplete="off"
        lang="en-GB"
        rows={10}
        className={cx(
          'block min-h-72 w-full resize-none overflow-hidden bg-transparent px-5 py-5 text-[1.0625rem] leading-[1.85] text-ink sm:min-h-96 sm:px-8 sm:py-7',
          'placeholder:text-faint focus-visible:outline-none',
          readOnly && 'cursor-default text-muted',
        )}
      />

      <div
        className={cx(
          'z-10 flex items-center gap-3 rounded-b-3xl border-t border-line/80 bg-surface/95 px-3 py-2.5 backdrop-blur supports-[backdrop-filter]:bg-surface/85 sm:px-5',
          sticky && 'sticky',
        )}
        // Above the on-screen keyboard when it is open, otherwise above any fixed tab bar.
        style={sticky ? { bottom: keyboard > 0 ? keyboard : isMobile ? barHeight : 0 } : undefined}
      >
        <ProgressRing value={Math.min(words, goal)} max={goal} size={44} thickness={5} tone={reached ? 'good' : 'skill'} label={`${words} of ${goal} words`}>
          {reached ? <Check aria-hidden="true" className="size-4 text-good-ink" strokeWidth={3} /> : <span className="tabular text-xs font-bold text-muted">{Math.round((words / goal) * 100)}%</span>}
        </ProgressRing>
        <p className="sr-only" aria-live="polite">{saveState === 'restored' && storageKey ? 'Your saved draft is back.' : milestone}</p>
        <div id={hintId} className="min-w-0 flex-1">
          <p className="tabular font-display text-lg font-extrabold leading-tight text-ink">
            {words}
            <span className="text-sm font-bold text-muted"> / {goal} words</span>
          </p>
          <p className="truncate text-xs font-medium text-muted">
            {paragraphs} {paragraphs === 1 ? 'paragraph' : 'paragraphs'}
            {/* Once the minimum is met the ring shows a tick, so phones drop the words to save room. */}
            <span className={reached ? 'font-semibold text-good-ink max-sm:hidden' : undefined}> · {status}</span>
          </p>
        </div>
        <SaveBadge state={saveState} enabled={Boolean(storageKey)} />
        <div className="flex items-center">
          <IconButton label="Copy text" icon={Copy} size="sm" onClick={handleCopy} disabled={!value.trim()} />
          <IconButton label="Clear text" icon={Eraser} size="sm" onClick={handleClear} disabled={!value || readOnly} />
        </div>
      </div>
    </div>
  );
}
