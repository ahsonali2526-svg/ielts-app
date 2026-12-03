/**
 * The scrolling trail: a tall sky panel that climbs from the ground (bottom) to Cloud Nine (top). Each stage is a
 * block with its banner at the foot and its steps zig-zagging above; one SVG per stage draws the road between them,
 * gold where the learner has already been. DOM order is Stage 1 first (screen readers and keyboard go up the path),
 * shown bottom to top with `flex-col-reverse`.
 */
import { memo, useMemo } from 'react';
import { StarField } from '@/graphics/art';
import { cx, useIsMobile } from '@/ui';
import { DESKTOP_METRICS, litPoints, MOBILE_METRICS, stageGeometry, trailPath, type StageGeometry } from '../logic/geometry';
import type { NodeStatus, PathStatus, StageStatus } from '../logic/progress';
import { StageBanner } from './StageBanner';
import { BackCloud, Ground, Summit } from './TrailArt';
import { TrailNode } from './TrailNode';

export interface TrailProps {
  status: PathStatus;
  onOpen?: (node: NodeStatus) => void;
  /** Stages cleared during this visit (their banners pop). */
  freshStages?: readonly string[];
}

const ROAD = 'color-mix(in oklab, var(--art-near-cloud) 55%, transparent)';

function StageBlock({ s, geo, state, startIndex, total, onOpen, fresh }: {
  s: StageStatus; geo: StageGeometry; state: 'below' | 'current' | 'above'; startIndex: number; total: number;
  onOpen?: (node: NodeStatus) => void; fresh: boolean;
}) {
  const nextIndex = s.nodes.findIndex((n) => n.state === 'next');
  const full = trailPath(geo.points);
  const lit = trailPath(geo.points.slice(0, litPoints(geo, state, nextIndex)));
  // Background clouds alternate sides per stage; they sit behind everything and never take clicks.
  const left = s.stage.number % 2 === 0;
  return (
    <section
      id={`stage-${s.stage.id}`}
      aria-label={`Stage ${s.stage.number}: ${s.stage.title}, ${s.done} of ${s.total} done`}
      className="relative scroll-mt-24"
      style={{ height: geo.height }}
    >
      <BackCloud className={cx('pointer-events-none absolute w-28 opacity-70 sm:w-40', left ? '-left-6' : '-right-6')} style={{ top: geo.height * 0.38 }} />
      <BackCloud className={cx('pointer-events-none absolute w-16 opacity-50 sm:w-24', left ? 'right-[6%]' : 'left-[6%]')} style={{ top: geo.height * 0.12 }} />
      <svg viewBox={`0 0 100 ${geo.height}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
        <path d={full} fill="none" stroke={ROAD} strokeWidth={14} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <path d={full} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={3} strokeLinecap="round" strokeDasharray="0.5 11" vectorEffect="non-scaling-stroke" />
        {lit && (
          <>
            <path d={lit} fill="none" stroke="#f59e0b" strokeOpacity={0.9} strokeWidth={7} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <path d={lit} fill="none" stroke="#ffe9a3" strokeWidth={2.5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </>
        )}
      </svg>
      <div data-banner className="absolute inset-x-0 -translate-y-1/2" style={{ top: geo.banner.y }}>
        <StageBanner status={s} current={state === 'current'} fresh={fresh} />
      </div>
      {s.nodes.map((n, i) => {
        const at = geo.nodes[i];
        return at ? <TrailNode key={n.node.id} status={n} at={at} step={startIndex + i + 1} total={total} onOpen={onOpen} /> : null;
      })}
    </section>
  );
}

export const Trail = memo(function Trail({ status, onOpen, freshStages = [] }: TrailProps) {
  const mobile = useIsMobile();
  const metrics = mobile ? MOBILE_METRICS : DESKTOP_METRICS;
  const blocks = useMemo(() => {
    let start = 0;
    return status.stages.map((s) => {
      const geo = stageGeometry(s.nodes.length, start, metrics);
      const block = { s, geo, startIndex: start };
      start += s.nodes.length;
      return block;
    });
  }, [status.stages, metrics]);
  const currentId = status.currentStage?.stage.id;
  const currentIdx = status.stages.findIndex((s) => s.stage.id === currentId);
  const summit = status.total > 0 && status.next === null;

  return (
    <div
      className="relative isolate -mx-4 overflow-hidden sm:mx-0 sm:rounded-3xl sm:border sm:border-line/60 sm:shadow-card"
      style={{ background: 'linear-gradient(to top, var(--art-sky-4) 0%, var(--art-sky-3) 22%, var(--art-sky-2) 55%, var(--art-sky-1) 100%)' }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[44rem]" style={{ opacity: 'var(--art-star-o)' }} aria-hidden="true">
        <StarField className="absolute inset-0" count={70} seed={9} />
      </div>
      <div className="relative">
        <Summit reached={summit} />
        <ol className="flex list-none flex-col-reverse p-0" aria-label="Learning path, from Stage 1 at the bottom">
          {blocks.map(({ s, geo, startIndex }, i) => (
            <li key={s.stage.id}>
              <StageBlock
                s={s}
                geo={geo}
                state={summit || i < currentIdx ? 'below' : i === currentIdx ? 'current' : 'above'}
                startIndex={startIndex}
                total={status.total}
                onOpen={onOpen}
                fresh={freshStages.includes(s.stage.id)}
              />
            </li>
          ))}
        </ol>
        <Ground />
      </div>
    </div>
  );
});
