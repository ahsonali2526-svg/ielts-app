/**
 * Decorative pieces of the trail's sky: the Cloud Nine summit at the top, the ground with hills at the bottom and
 * drifting background clouds. Colours come from the art module's theme variables (`--art-*`), so dawn in light
 * theme and a starry night in dark theme, like the rest of the illustrated world.
 */
import { memo, useId } from 'react';
import { Mascot, Sparkles } from '@/graphics/art';

const CLOUD = 'M18 60A18 18 0 0 1 16.1 24.1A24 24 0 0 1 60.1 12.9A17 17 0 0 1 84.8 25.1A17.5 17.5 0 0 1 82.5 60Z';

/** A soft background cloud (on the 100 x 60 cloud grid). */
export function BackCloud({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 100 62" className={className} style={style} aria-hidden="true">
      <path d={CLOUD} fill="var(--art-far-cloud)" />
    </svg>
  );
}

export const Summit = memo(function Summit({ reached }: { reached: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <div id="path-summit" className="relative flex h-[17rem] flex-col items-center justify-end pb-4">
      <svg viewBox="0 0 320 200" className="absolute bottom-6 left-1/2 w-[19rem] -translate-x-1/2" aria-hidden="true">
        <defs>
          <radialGradient id={`${uid}g`}>
            <stop offset="0" stopColor="#fff3b0" stopOpacity={0.95} />
            <stop offset="0.55" stopColor="#fbbf24" stopOpacity={0.3} />
            <stop offset="1" stopColor="#fbbf24" stopOpacity={0} />
          </radialGradient>
          <linearGradient id={`${uid}n`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8b7dff" />
            <stop offset="1" stopColor="#f472b6" />
          </linearGradient>
        </defs>
        <g className="animate-float" style={{ transformOrigin: '160px 120px' }}>
          <circle cx={160} cy={118} r={100} fill={`url(#${uid}g)`} />
        </g>
        {/* flag */}
        <path d="M206 92V40" stroke="#4636c9" strokeWidth={3} strokeLinecap="round" />
        <circle cx={206} cy={38} r={3.2} fill="#ffc531" />
        <path d="M208 43Q219 39 228 45T241 47L235 54.5L241 63Q232 67 223 61.5T208 61Z" fill="#f472b6" />
        {/* the cloud */}
        <path d={CLOUD} transform="translate(78 78) scale(1.64 1.4)" fill="var(--art-near-cloud-shade)" />
        <path d={CLOUD} transform="translate(78 74) scale(1.64 1.4)" fill="#fff" />
        <text x={160} y={150} textAnchor="middle" fontSize={44} fontWeight={800} fontFamily="var(--font-display)" fill={`url(#${uid}n)`}>9</text>
      </svg>
      <Sparkles size={30} color="var(--gold)" className="absolute left-[22%] top-12" />
      <Sparkles size={22} color="#fff" className="absolute right-[24%] top-6" />
      {reached && (
        <div className="absolute bottom-[8.5rem] left-1/2 -translate-x-[150%]">
          <Mascot mood="cheer" size={72} animated />
        </div>
      )}
      <div className="relative rounded-full bg-surface/90 px-4 py-1.5 text-center shadow-card backdrop-blur-md">
        <p className="font-display text-base font-extrabold tracking-tight text-ink">Cloud Nine</p>
        <p className="text-xs font-semibold text-muted tabular">9,000 m · test ready</p>
      </div>
    </div>
  );
});

export const Ground = memo(function Ground() {
  return (
    <div className="relative h-36">
      <svg viewBox="0 0 400 140" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
        <path d="M0 62C60 34 120 46 190 58C270 72 330 40 400 50V140H0Z" fill="var(--art-hill-1)" />
        <path d="M0 96C80 76 170 92 250 98C330 104 370 86 400 90V140H0Z" fill="var(--art-hill-2)" />
      </svg>
      <svg viewBox="0 0 400 140" className="absolute bottom-0 left-0 w-full" aria-hidden="true" preserveAspectRatio="xMidYMax meet">
        <g fill="var(--art-hill-3)">
          {[[40, 104, 1], [58, 108, 0.7], [330, 100, 0.9], [350, 104, 1.1], [372, 108, 0.7]].map(([x, y, s]) => (
            <path key={`${x}`} d="M0 0L-9 18H-4L-11 30H11L4 18H9Z" transform={`translate(${x} ${(y ?? 0) - 30 * (s ?? 1)}) scale(${s})`} />
          ))}
        </g>
      </svg>
      <div className="absolute inset-x-0 bottom-5 flex justify-center">
        <p className="rounded-full bg-surface/90 px-4 py-1.5 text-center shadow-card backdrop-blur-md">
          <span className="block font-display text-sm font-extrabold text-ink">Ground level</span>
          <span className="block text-xs font-semibold text-muted">Your climb starts here</span>
        </p>
      </div>
    </div>
  );
});
