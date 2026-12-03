/**
 * "Sound check": speaks one short sentence so the learner can set their volume before a recording starts.
 * `compact` fits a toolbar: the status line is read out to screen readers only, and the result shows on the button
 * itself (a tick once heard, a muted speaker with the reason in a tooltip when it failed).
 */
import { useState } from 'react';
import { AudioLines, Check, Volume2, VolumeX } from 'lucide-react';
import { Button, Tooltip, cx, type ButtonSize, type ButtonVariant } from '@/ui';
import type { Accent } from '@/lib/speech';
import { useSpeak } from '../useSpeak';

export const SOUND_CHECK_TEXT = 'This is a sound check. If you can hear this clearly, you are ready to begin.';

export interface SoundCheckProps {
  accent?: Accent;
  size?: ButtonSize;
  variant?: ButtonVariant;
  /** Where the status line sits under the button. */
  align?: 'start' | 'center' | 'end';
  /** No visible status line (for a header or toolbar). */
  compact?: boolean;
  /** Icon only when the nearest `@container` is narrower than 24rem (the label stays for screen readers). */
  iconOnlyWhenNarrow?: boolean;
  className?: string;
}

type Result = 'idle' | 'heard' | 'failed';

export function SoundCheck({ accent, size = 'sm', variant = 'outline', align = 'end', compact = false, iconOnlyWhenNarrow = false, className }: SoundCheckProps) {
  const { speak, stop, speaking, supported, error } = useSpeak();
  const [result, setResult] = useState<Result>('idle');
  if (!supported) return null;
  const failure = error?.message ?? 'No sound came out. Check your volume.';
  const status = speaking ? 'Playing a test sentence.' : result === 'heard' ? 'Heard that? You are ready.' : result === 'failed' ? failure : '';
  const icon = speaking ? AudioLines : result === 'failed' ? VolumeX : result === 'heard' && compact ? Check : Volume2;
  const button = (
    <Button
      size={size}
      variant={variant}
      icon={icon}
      aria-pressed={speaking}
      className={iconOnlyWhenNarrow ? '@max-sm:w-9 @max-sm:gap-0 @max-sm:px-0' : undefined}
      onClick={() => {
        if (speaking) {
          stop();
          return;
        }
        setResult('idle');
        void speak(SOUND_CHECK_TEXT, { accent, onEnd: (outcome) => setResult(outcome === 'ended' ? 'heard' : outcome === 'cancelled' ? 'idle' : 'failed') });
      }}
    >
      <span className={iconOnlyWhenNarrow ? '@max-sm:sr-only' : undefined}>{speaking ? 'Stop check' : 'Sound check'}</span>
    </Button>
  );
  return (
    <div className={cx('flex flex-col gap-1', align === 'start' ? 'items-start' : align === 'center' ? 'items-center' : 'items-end', className)}>
      {(compact && result === 'failed' && !speaking) || iconOnlyWhenNarrow ? (
        <Tooltip content={compact && result === 'failed' && !speaking ? failure : speaking ? 'Stop check' : 'Sound check'} describe={false}>
          {button}
        </Tooltip>
      ) : (
        button
      )}
      <span role="status" className={cx(compact ? 'sr-only' : 'min-h-4 text-xs font-medium', result === 'failed' ? 'text-warn-ink' : 'text-muted')}>
        {status}
      </span>
    </div>
  );
}
