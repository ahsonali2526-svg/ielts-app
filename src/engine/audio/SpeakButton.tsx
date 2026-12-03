/**
 * SpeakButton: a small round button that says a word or a sentence aloud. Press again to stop. It pulses while it
 * speaks and, where the browser cannot read aloud, stays visible but inert with a tooltip (or hides itself).
 */
import { AudioLines, Volume2, VolumeX } from 'lucide-react';
import { Tooltip, cx } from '@/ui';
import type { Accent } from '@/lib/speech';
import { useSpeak } from './useSpeak';

export type SpeakButtonSize = 'sm' | 'md' | 'lg';
export type SpeakButtonVariant = 'soft' | 'solid' | 'ghost';

export interface SpeakButtonProps {
  /** What to say. */
  text: string;
  /** Accent to prefer (default: the learner's setting). */
  accent?: Accent;
  size?: SpeakButtonSize;
  /** Accessible name and tooltip. Default: "Listen to “word”" for short text, "Listen" for a sentence. */
  label?: string;
  /** Speed (default: the learner's setting). */
  rate?: number;
  variant?: SpeakButtonVariant;
  /** Render nothing where speech is unsupported (default: a disabled button with an explanation). */
  hideWhenUnsupported?: boolean;
  className?: string;
}

const UNSUPPORTED = 'Read aloud is not available in this browser';

export function SpeakButton({ text, accent, size = 'md', label, rate, variant = 'soft', hideWhenUnsupported = false, className }: SpeakButtonProps) {
  const { speak, stop, speaking, supported, error } = useSpeak();
  if (!supported && hideWhenUnsupported) return null;
  const name = label ?? defaultLabel(text);
  return (
    <SpeakButtonView
      label={name}
      size={size}
      variant={variant}
      speaking={speaking}
      supported={supported}
      problem={error && error.code !== 'interrupted' ? error.message : null}
      onClick={() => (speaking ? stop() : void speak(text, { accent, rate }))}
      className={className}
    />
  );
}

export function defaultLabel(text: string): string {
  const t = text.trim();
  return t.length > 0 && t.length <= 32 && !/[.!?]\s/.test(t) ? `Listen to “${t}”` : 'Listen';
}

const SIZES: Record<SpeakButtonSize, { box: string; icon: string }> = {
  // sm keeps a 44px touch target through its ::before, like the kit's small buttons.
  sm: { box: "size-9 before:absolute before:-inset-1 before:content-['']", icon: 'size-4' },
  md: { box: 'size-11', icon: 'size-5' },
  lg: { box: 'size-14', icon: 'size-6' },
};

const VARIANTS: Record<SpeakButtonVariant, string> = {
  soft: 'bg-skill-soft text-skill-ink hover:bg-[color-mix(in_oklab,var(--skill)_22%,var(--surface))]',
  solid:
    'bg-linear-to-br from-skill-from to-skill-to text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),inset_0_-2px_0_rgb(0_0_0/0.16),0_8px_16px_-8px_var(--skill)] hover:brightness-[1.06]',
  ghost: 'text-skill-ink hover:bg-skill-soft',
};

export interface SpeakButtonViewProps {
  label: string;
  size?: SpeakButtonSize;
  variant?: SpeakButtonVariant;
  speaking: boolean;
  supported: boolean;
  /** A friendly message from the last failed attempt (shown as the tooltip). */
  problem?: string | null;
  onClick?: () => void;
  className?: string;
}

/** The look of SpeakButton without its speech hook (used by the gallery to show each state). */
export function SpeakButtonView({ label, size = 'md', variant = 'soft', speaking, supported, problem, onClick, className }: SpeakButtonViewProps) {
  const s = SIZES[size];
  const Icon = !supported || problem ? VolumeX : speaking ? AudioLines : Volume2;
  const tip = !supported ? UNSUPPORTED : speaking ? 'Stop' : (problem ?? label);
  return (
    <Tooltip content={tip} describe={!supported || Boolean(problem)}>
      <button
        type="button"
        aria-label={speaking ? `Stop. ${label}` : label}
        aria-disabled={supported ? undefined : true}
        data-speaking={speaking || undefined}
        onClick={supported ? onClick : undefined}
        className={cx(
          'relative inline-grid shrink-0 place-items-center rounded-full transition-[transform,background-color,box-shadow,filter] duration-150 active:scale-95',
          s.box,
          VARIANTS[variant],
          speaking && 'ring-2 ring-skill/60 ring-offset-2 ring-offset-surface',
          !supported && 'cursor-not-allowed opacity-50 active:scale-100',
          className,
        )}
      >
        {speaking ? <span aria-hidden="true" className="pointer-events-none absolute inset-0 animate-pulse-ring rounded-full bg-skill/30" /> : null}
        <Icon aria-hidden="true" className={cx('relative', s.icon)} strokeWidth={2.25} />
      </button>
    </Tooltip>
  );
}
