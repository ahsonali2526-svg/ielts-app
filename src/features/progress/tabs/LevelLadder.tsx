/** The 20 levels from Ground Crew to Cloud Nine, highest at the top, with the learner's rung lit and the next one named. */
import { useEffect, useRef } from 'react';
import { Check, Lock } from 'lucide-react';
import { LevelEmblem } from '@/graphics/art';
import { Card, ProgressBar, cx } from '@/ui';
import type { LadderRung } from '../logic/badges';
import { formatCount } from '../logic/format';

export function LevelLadder({ rungs, xp }: { rungs: readonly LadderRung[]; xp: number }) {
  const current = rungs.find((r) => r.state === 'current');
  const next = current ? rungs.find((r) => r.level === current.level + 1) : undefined;
  const top = [...rungs].reverse();
  const listRef = useRef<HTMLOListElement>(null);
  const level = current?.level;
  // The list is a scroll box: bring the learner's own rung into view without moving the page.
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!list || !row) return;
    list.scrollTop = Math.max(0, row.offsetTop - list.clientHeight / 2 + row.clientHeight / 2);
  }, [level]);
  return (
    <Card padding="none" as="section" aria-labelledby="ladder-title" className="overflow-hidden">
      <div className="bg-linear-to-br from-brand/15 to-gold/15 p-5">
        <h2 id="ladder-title" className="font-display text-lg font-extrabold tracking-tight text-ink">The climb to Cloud Nine</h2>
        <p className="mt-1 text-sm text-muted">
          {next ? <>Next stop: <strong className="text-ink">{next.title}</strong> at {formatCount(next.xp)} XP ({formatCount(Math.max(0, next.xp - xp))} to go).</> : 'You reached the top. Legendary!'}
        </p>
      </div>
      <ol ref={listRef} tabIndex={0} className="relative flex max-h-[34rem] flex-col overflow-y-auto px-3 py-3 lg:max-h-[calc(100vh-10rem)]" aria-label="All levels">
        {top.map((r) => (
          <li
            key={r.level}
            aria-current={r.state === 'current' ? 'step' : undefined}
            className={cx(
              'flex items-center gap-3 rounded-2xl px-2.5 py-2',
              r.state === 'current' && 'bg-brand-soft ring-2 ring-brand/40',
            )}
          >
            <LevelEmblem level={r.level} size={r.state === 'current' ? 48 : 38} className={cx('shrink-0', r.state === 'ahead' && 'opacity-45 grayscale')} />
            <div className="min-w-0 flex-1">
              <p className={cx('truncate font-display font-extrabold', r.state === 'ahead' ? 'text-muted' : 'text-ink')}>
                <span className="tabular">{r.level}</span> · {r.title}
              </p>
              {r.state === 'current' ? (
                <ProgressBar value={r.progress} max={1} size="sm" tone="gold" className="mt-1" aria-label={`Through level ${r.level}`} />
              ) : (
                <p className="tabular text-xs font-semibold text-muted">{formatCount(r.xp)} XP · {formatCount(r.altitude)} m</p>
              )}
            </div>
            {r.state === 'reached' ? (
              <Check aria-label="Reached" className="size-4 shrink-0 text-good" strokeWidth={3} />
            ) : r.state === 'ahead' ? (
              <Lock aria-label="Ahead" className="size-4 shrink-0 text-faint" />
            ) : (
              <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[0.6875rem] font-bold uppercase tracking-wide text-white">You</span>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
