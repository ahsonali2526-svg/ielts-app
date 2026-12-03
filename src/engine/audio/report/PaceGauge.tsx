/**
 * Speaking pace on a half dial from 60 to 200 words a minute. The comfortable zone (110 to 160, speaking.md 8.2)
 * is green, careful / fast are amber, the extremes red; the zone the learner is in is drawn at full strength and
 * named in words below, so colour is never the only signal.
 */
import { arcPath, polar } from '@/graphics/charts';
import { cx } from '@/ui';
import { PACE, paceZone } from '@/lib/speech';
import { PACE_BANDS, PACE_SCALE, paceAngle, paceZoneLabel } from '../logic/timing';

export interface PaceGaugeProps {
  wpm: number;
  className?: string;
}

const TONE_STROKE = { good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)' } as const;
const TICKS = [PACE.slow, PACE.min, PACE.max, PACE.veryFast];

const W = 300;
const CX = 150;
const CY = 150;
const R = 112;
const STROKE = 18;

export function PaceGauge({ wpm, className }: PaceGaugeProps) {
  const zone = paceZone(wpm);
  const angle = paceAngle(wpm);
  // A knob on the arc and a short pointer inside it: the middle stays free for the number.
  const [kx, ky] = polar(CX, CY, R, angle);
  const [px0, py0] = polar(CX, CY, R - STROKE / 2 - 18, angle);
  const [px1, py1] = polar(CX, CY, R - STROKE / 2 - 6, angle);
  const label = `Pace ${Math.round(wpm)} words a minute: ${paceZoneLabel(zone).toLowerCase()}. The comfortable zone is ${PACE.min} to ${PACE.max}.`;
  return (
    <svg role="img" aria-label={label} viewBox={`0 -4 ${W} 182`} className={cx('h-auto w-full', className)} style={{ maxWidth: W }}>
      {PACE_BANDS.map((band) => {
        const a0 = paceAngle(band.from) + 0.9;
        const a1 = paceAngle(band.to) - 0.9;
        const mine = band.zone === zone;
        return (
          <path
            key={band.zone}
            d={arcPath(CX, CY, R, a0, a1)}
            fill="none"
            strokeWidth={mine ? STROKE + 4 : STROKE}
            strokeLinecap="butt"
            style={{ stroke: TONE_STROKE[band.tone], opacity: mine ? 1 : 0.28, transition: 'opacity 300ms ease' }}
          />
        );
      })}
      {TICKS.map((t) => {
        const [x, y] = polar(CX, CY, R + STROKE / 2 + 19, paceAngle(t));
        return (
          <text key={t} x={x} y={y} dy="0.35em" textAnchor="middle" fontSize="12" fontWeight={600} className="tabular fill-muted">
            {t}
          </text>
        );
      })}
      <text x={CX - R} y={CY + 22} textAnchor="middle" fontSize="12" className="fill-faint">
        {PACE_SCALE.min}
      </text>
      <text x={CX + R} y={CY + 22} textAnchor="middle" fontSize="12" className="fill-faint">
        {PACE_SCALE.max}
      </text>
      <line x1={px0} y1={py0} x2={px1} y2={py1} strokeWidth={3.5} strokeLinecap="round" style={{ stroke: 'var(--ink)' }} />
      <circle cx={kx} cy={ky} r={STROKE / 2 + 2} className="fill-surface" strokeWidth={3.5} style={{ stroke: 'var(--ink)' }} />
      <text x={CX} y={CY - 18} textAnchor="middle" fontSize="40" fontWeight={800} className="tabular fill-ink" style={{ fontFamily: 'var(--font-display)', letterSpacing: '-0.02em' }}>
        {Math.round(wpm)}
      </text>
      <text x={CX} y={CY + 4} textAnchor="middle" fontSize="12.5" fontWeight={600} className="fill-muted">
        words a minute
      </text>
    </svg>
  );
}
