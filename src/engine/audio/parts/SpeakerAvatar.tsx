/**
 * A speaker's avatar disc and name chip, coloured by the speaker's scope (see logic/speakers.ts).
 */
import { Headphones } from 'lucide-react';
import { Badge, cx } from '@/ui';
import { NARRATOR_ID, type SpeakerStyle } from '../logic/speakers';

export interface SpeakerAvatarProps {
  speaker: SpeakerStyle;
  /** Diameter in px. Default 36. */
  size?: number;
  /** A soft glowing ring: this speaker is talking now. */
  active?: boolean;
  className?: string;
}

export function SpeakerAvatar({ speaker, size = 36, active = false, className }: SpeakerAvatarProps) {
  const narrator = speaker.id === NARRATOR_ID;
  return (
    <span
      aria-hidden="true"
      className={cx(
        speaker.scope,
        'relative inline-grid shrink-0 place-items-center rounded-full font-display font-extrabold leading-none select-none',
        narrator ? 'bg-surface-3 text-muted' : 'bg-linear-to-br from-skill-from to-skill-to text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3)]',
        active && 'ring-[3px] ring-skill/35 ring-offset-2 ring-offset-surface',
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
    >
      {narrator ? <Headphones className="size-[48%]" strokeWidth={2.25} /> : speaker.initial}
    </span>
  );
}

export interface SpeakerChipProps {
  speaker: SpeakerStyle;
  /** e.g. "Australian voice". */
  detail?: string | null;
  active?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/** Avatar, name and role in a pill: "now speaking" and the speaker legend. */
export function SpeakerChip({ speaker, detail, active = false, size = 'md', className }: SpeakerChipProps) {
  const small = size === 'sm';
  return (
    <span
      className={cx(
        speaker.scope,
        'inline-flex min-w-0 max-w-full items-center rounded-full border bg-surface',
        small ? 'gap-1.5 py-0.5 pr-2.5 pl-0.5' : 'gap-2.5 py-1 pr-3.5 pl-1',
        active ? 'border-skill/50 bg-skill-soft' : 'border-line',
        className,
      )}
    >
      <SpeakerAvatar speaker={speaker} size={small ? 22 : 32} />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className={cx('truncate font-display font-bold text-ink', small ? 'text-[0.8125rem]' : 'text-[0.9375rem]')}>{speaker.name}</span>
        {!small && (speaker.role || detail) ? (
          <span className="truncate text-xs text-muted">{[speaker.role, detail].filter(Boolean).join(' · ')}</span>
        ) : null}
      </span>
      {small && detail ? (
        <Badge size="sm" tone="neutral" className="ml-0.5 shrink-0">
          {detail}
        </Badge>
      ) : null}
    </span>
  );
}
