/** Small building blocks shared by the five exercise views. */
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { Volume2 } from 'lucide-react';
import { cx, IconButton } from '@/ui';
import { useProfile } from '@/store';
import { getVoicesNow, isTtsSupported, pickVoice, speak, type SpeakHandle } from '@/lib/speech';
import { GAP_RE } from '../mark';

export type Tone = 'idle' | 'filled' | 'good' | 'bad';

const BLANK_TONE: Record<Tone, string> = {
  idle: 'border-line-strong text-transparent',
  filled: 'border-skill text-skill-ink',
  good: 'border-good text-good-ink',
  bad: 'border-bad text-bad-ink line-through decoration-2',
};

/**
 * A sentence whose "____" gaps show as soft blanks, optionally filled with the chosen option (one fill per gap,
 * or a single fill split on " / " when the sentence has several gaps: "think / am thinking").
 */
export function GapSentence({ text, fill, tone = 'idle', className }: { text: string; fill?: string | null; tone?: Tone; className?: string }) {
  const parts = text.split(new RegExp(GAP_RE.source, 'g'));
  const gaps = parts.length - 1;
  const fills = fill ? (gaps > 1 ? fill.split(/\s+\/\s+/) : [fill]) : [];
  const usable = fills.length === gaps ? fills : [];
  return (
    <p className={className}>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {part}
          {i < gaps ? (
            <span
              className={cx(
                'mx-0.5 inline-block min-w-[3.5ch] border-b-[3px] px-1 text-center leading-tight transition-colors duration-200',
                usable[i] ? BLANK_TONE[tone === 'idle' ? 'filled' : tone] : BLANK_TONE.idle,
              )}
            >
              {usable[i] ? <span className="animate-pop inline-block">{usable[i]}</span> : '    '}
              <span className="sr-only">{usable[i] ? '' : 'blank'}</span>
            </span>
          ) : null}
        </Fragment>
      ))}
    </p>
  );
}

/** A tiny key hint ("1", "2" ...) on option cards; hidden on touch-first phones where it means nothing. */
export function KeyHint({ children, active, tone }: { children: ReactNode; active?: boolean; tone?: Tone }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'grid size-7 shrink-0 place-items-center rounded-lg border text-xs font-bold tabular transition-colors',
        tone === 'good'
          ? 'border-good-ink bg-good-ink text-surface'
          : tone === 'bad'
            ? 'border-bad-ink bg-bad-ink text-surface'
            : active
              ? 'border-skill-ink bg-skill-ink text-surface'
              : 'border-line-strong bg-surface-2 text-muted',
      )}
    >
      {children}
    </span>
  );
}

/** Reads `text` aloud with the learner's voice settings. Renders nothing where speech is unavailable. */
export function SayButton({ text, size = 'md', className }: { text: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const [supported] = useState(() => {
    try {
      return isTtsSupported();
    } catch {
      return false;
    }
  });
  const [speaking, setSpeaking] = useState(false);
  const handle = useRef<SpeakHandle | null>(null);
  useEffect(() => () => handle.current?.cancel(), []);
  if (!supported) return null;
  const say = () => {
    const { ttsRate, ttsAccent } = useProfile.getState().settings;
    handle.current?.cancel();
    const voice = pickVoice(getVoicesNow(), { accent: ttsAccent === 'auto' ? 'british' : ttsAccent });
    setSpeaking(true);
    handle.current = speak(text, { voice, rate: ttsRate, onEnd: () => setSpeaking(false) });
  };
  return (
    <IconButton
      label={`Listen: ${text}`}
      icon={Volume2}
      variant="soft"
      size={size}
      round
      onClick={say}
      className={cx(speaking && 'animate-pulse', className)}
    />
  );
}

/** Small shake for a wrong answer (motion keyframes; skipped under reduced motion by the caller). */
export const SHAKE = { x: [0, -9, 8, -6, 5, -2, 0], transition: { duration: 0.45 } };

/**
 * Should a page-wide shortcut ignore this key press? Yes when the learner is typing in a field, or when a dialog
 * (the "Leave this practice?" confirm, any modal) has focus: number keys must not change an answer behind it.
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true;
  return target.closest('[role="dialog"], [role="alertdialog"], [aria-modal="true"]') !== null;
}

/** The digit a key press means (1-9, 0), or null. Ignores presses with modifiers. */
export function digitOf(event: KeyboardEvent): number | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  return /^[0-9]$/.test(event.key) ? Number(event.key) : null;
}
