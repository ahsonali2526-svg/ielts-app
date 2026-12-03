/**
 * The examiner, drawn as a video-call tile: Nimbus in front of the sky, a name plate, and a live status (speaking
 * with moving bars, listening, thinking). `compact` is a one-line version for question cards and phones.
 * Decorative art is hidden from assistive tech; the status is announced as text.
 */
import { memo } from 'react';
import { Ear, Hourglass, PartyPopper, Volume2 } from 'lucide-react';
import { Mascot, SkyScene, type MascotMood } from '@/graphics/art';
import { cx } from '@/ui';
import { EXAMINER_NAME } from '../logic/interview';
import '../speaking.css';

export type ExaminerState = 'idle' | 'speaking' | 'listening' | 'thinking' | 'done';

const MOOD: Record<ExaminerState, MascotMood> = { idle: 'happy', speaking: 'speak', listening: 'listen', thinking: 'think', done: 'cheer' };
const STATUS: Record<ExaminerState, string> = {
  idle: 'Ready',
  speaking: 'Speaking',
  listening: 'Listening to you',
  thinking: 'Waiting while you prepare',
  done: 'Test complete',
};

export interface ExaminerTileProps {
  state: ExaminerState;
  compact?: boolean;
  className?: string;
}

export const ExaminerTile = memo(function ExaminerTile({ state, compact = false, className }: ExaminerTileProps) {
  if (compact) {
    return (
      <div className={cx('flex min-w-0 items-center gap-3', className)}>
        <span className="relative grid size-14 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to shadow-card">
          {state === 'speaking' ? <span aria-hidden="true" className="absolute inset-0 animate-pulse-ring rounded-2xl border-2 border-skill" /> : null}
          <Mascot mood={MOOD[state]} size={50} />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-[0.9375rem] font-extrabold text-ink">{EXAMINER_NAME}, your examiner</span>
          <StatusLine state={state} />
        </span>
      </div>
    );
  }
  return (
    <div className={cx('relative isolate aspect-[4/3] w-full overflow-hidden rounded-3xl bg-surface-2 shadow-card ring-1 ring-line sm:aspect-[16/10]', className)}>
      <SkyScene className="absolute inset-0 -z-10 size-full" animated={state === 'speaking'} />
      <div className="absolute inset-0 grid place-items-center pb-6">
        <div className="relative">
          {state === 'speaking' ? (
            <>
              <span aria-hidden="true" className="absolute inset-4 animate-pulse-ring rounded-full border-4 border-white/70" />
              <span aria-hidden="true" className="absolute inset-4 animate-pulse-ring rounded-full border-4 border-white/50 [animation-delay:0.8s]" />
            </>
          ) : null}
          <Mascot mood={MOOD[state]} size={168} animated className="relative h-auto w-[min(168px,42vw)]" />
        </div>
      </div>
      <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-2 rounded-full bg-surface/90 py-1.5 pl-1.5 pr-3 shadow-card backdrop-blur">
          <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-linear-to-br from-skill-from to-skill-to text-xs font-extrabold text-white">
            {EXAMINER_NAME.charAt(0)}
          </span>
          <span className="truncate font-display text-sm font-extrabold text-ink">{EXAMINER_NAME}</span>
          <span className="hidden text-xs font-semibold text-muted sm:inline">Examiner</span>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1.5 shadow-card backdrop-blur">
          <StatusLine state={state} />
        </span>
      </div>
    </div>
  );
});

function StatusLine({ state }: { state: ExaminerState }) {
  const Icon = state === 'listening' ? Ear : state === 'thinking' ? Hourglass : state === 'done' ? PartyPopper : Volume2;
  return (
    <span role="status" className={cx('flex items-center gap-1.5 text-xs font-bold', state === 'speaking' || state === 'listening' ? 'text-skill-ink' : 'text-muted')}>
      {state === 'speaking' ? <Bars /> : <Icon aria-hidden="true" className="size-3.5" />}
      {STATUS[state]}
    </span>
  );
}

/** Three bars that bounce while the examiner talks (frozen by the reduced-motion switch on a natural shape). */
function Bars() {
  return (
    <span aria-hidden="true" className="flex h-3.5 items-end gap-[2px]">
      {[0.55, 1, 0.7].map((h, i) => (
        <span
          key={i}
          className="c9-sp-bar w-[3px] rounded-full bg-skill"
          style={{ height: `${h * 100}%`, animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}
