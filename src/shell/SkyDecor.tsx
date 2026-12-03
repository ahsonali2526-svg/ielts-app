import { memo } from 'react';
import { StarField } from '@/graphics/art';

/* One soft cloud: overlapping puffs with a rounded base (no hard edges), in currentColor so the layer can tint it. */
function Cloud({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 96" aria-hidden className={className}>
      <g fill="currentColor">
        <circle cx="58" cy="56" r="28" />
        <circle cx="96" cy="40" r="36" />
        <circle cx="138" cy="52" r="30" />
        <circle cx="168" cy="66" r="20" />
        <circle cx="30" cy="70" r="20" />
        <rect x="30" y="52" width="140" height="38" rx="19" />
      </g>
    </svg>
  );
}

/**
 * Decorative sky above the content: a few slow clouds (and faint stars at night) in the top band of the page only.
 * Faint by design, fades out downwards, kept clear of the heading on the left, behind everything and ignoring the
 * pointer, so it never competes with text. Motion is CSS only, so the global reduced-motion switch stills it.
 */
export const SkyDecor = memo(function SkyDecor() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[22rem] overflow-hidden [mask-image:linear-gradient(to_bottom,black_35%,transparent)]"
    >
      <div className="absolute right-0 top-0 hidden h-3/4 w-[45%] opacity-45 [mask-image:linear-gradient(to_left,black_40%,transparent)] dark:block">
        <StarField count={28} seed={11} />
      </div>
      <div className="absolute inset-0 text-surface dark:text-ink">
        <div className="absolute -left-16 -top-6 hidden w-72 animate-float [animation-duration:13s] md:block">
          <Cloud className="w-full opacity-45 dark:opacity-[0.035]" />
        </div>
        <div className="absolute -right-10 -top-4 w-52 animate-float [animation-delay:-4s] [animation-duration:17s] sm:right-[5%] sm:top-2 sm:w-96">
          <Cloud className="w-full opacity-55 dark:opacity-[0.045]" />
        </div>
        <div className="absolute right-[36%] top-40 hidden w-36 animate-float [animation-delay:-8s] [animation-duration:15s] lg:block">
          <Cloud className="w-full opacity-35 dark:opacity-[0.03]" />
        </div>
      </div>
    </div>
  );
});
