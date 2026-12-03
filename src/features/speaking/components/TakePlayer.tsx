/**
 * Play back one of the learner's answers: a round play button, a progress track and the time. Chrome's recordings
 * report no duration, so progress is measured against the take's own length. Only one take plays at a time.
 * Answers practised without recording show their length instead.
 */
import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Timer } from 'lucide-react';
import { Badge, cx } from '@/ui';
import type { SpeakingPart } from '@/lib/speech';
import { answerTiming, clock } from '../logic/session';
import type { StoredTake } from '../hooks/useTakes';

let playing: HTMLAudioElement | null = null;

export interface TakePlayerProps {
  take: StoredTake;
  label?: string;
  /** Show the timing verdict against this part's target. */
  part?: SpeakingPart;
  className?: string;
}

export function TakePlayer({ take, label = 'Your answer', part, className }: TakePlayerProps) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [on, setOn] = useState(false);
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const timing = part ? answerTiming(take.seconds, part) : null;
  const total = Math.max(0.1, take.seconds);

  useEffect(() => {
    const el = audio.current;
    return () => {
      if (el && playing === el) playing = null;
      try {
        el?.pause();
      } catch {
        /* element gone */
      }
    };
  }, []);

  const toggle = async () => {
    const el = audio.current;
    if (!el) return;
    try {
      if (!el.paused) {
        el.pause();
        return;
      }
      if (playing && playing !== el) playing.pause();
      playing = el;
      if (at >= total - 0.05) el.currentTime = 0;
      await el.play();
    } catch {
      setFailed(true);
      setOn(false);
    }
  };

  const chip = timing ? (
    <Badge size="sm" tone={timing.tone}>
      {timing.label}
    </Badge>
  ) : null;

  if (!take.url) {
    return (
      <div className={cx('flex items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-surface-2 px-4 py-3', className)}>
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface text-muted shadow-card">
          <Timer aria-hidden="true" className="size-4.5" />
        </span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="block font-semibold text-ink">{label}</span>
          <span className="text-muted">Practised aloud for {clock(take.seconds)}</span>
        </span>
        {chip}
      </div>
    );
  }

  const pct = Math.min(100, (at / total) * 100);
  return (
    <div className={cx('flex items-center gap-3 rounded-2xl border border-line bg-surface-2 px-3 py-2.5', className)}>
      <audio
        ref={audio}
        src={take.url}
        preload="metadata"
        onPlay={() => setOn(true)}
        onPause={() => setOn(false)}
        onEnded={() => {
          setOn(false);
          setAt(total);
        }}
        onTimeUpdate={(e) => setAt(Math.min(total, e.currentTarget.currentTime))}
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        onClick={() => void toggle()}
        disabled={failed}
        aria-label={on ? `Pause ${label.toLowerCase()}` : `Play ${label.toLowerCase()}`}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_8px_18px_-10px_var(--skill)] transition-transform hover:scale-105 active:scale-95 disabled:opacity-50"
      >
        {on ? <Pause aria-hidden="true" className="size-4.5" fill="currentColor" /> : <Play aria-hidden="true" className="ml-0.5 size-4.5" fill="currentColor" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate font-semibold text-ink">{label}</span>
          <span className="tabular shrink-0 text-xs font-semibold text-muted">
            {clock(at)} / {clock(take.seconds)}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
          <div className="h-full rounded-full bg-skill transition-[width] duration-200" style={{ width: `${pct}%` }} />
        </div>
        {failed ? <p className="mt-1 text-xs text-muted">This browser cannot play the recording back.</p> : null}
      </div>
      {chip}
    </div>
  );
}
