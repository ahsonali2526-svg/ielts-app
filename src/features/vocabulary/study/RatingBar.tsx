/**
 * The four rating buttons, each showing when the word would come back (from `previewIntervals`) and its key (1-4).
 */
import type { Rating } from '@/lib/srs';
import { Kbd, cx } from '@/ui';

export const RATING_META: Record<Rating, { label: string; hint: string; tone: string; key: string }> = {
  again: { label: 'Again', hint: 'I forgot', tone: 'border-bad/35 bg-bad-soft text-bad-ink hover:border-bad/60', key: '1' },
  hard: { label: 'Hard', hint: 'Took a while', tone: 'border-warn/35 bg-warn-soft text-warn-ink hover:border-warn/60', key: '2' },
  good: { label: 'Good', hint: 'Got it', tone: 'border-good/35 bg-good-soft text-good-ink hover:border-good/60', key: '3' },
  easy: { label: 'Easy', hint: 'Too easy', tone: 'border-info/35 bg-info-soft text-info-ink hover:border-info/60', key: '4' },
};

const ORDER: readonly Rating[] = ['again', 'hard', 'good', 'easy'];

interface RatingBarProps {
  intervals: Record<Rating, string>;
  onRate: (rating: Rating) => void;
  keyHints?: boolean;
}

export function RatingBar({ intervals, onRate, keyHints = true }: RatingBarProps) {
  return (
    <div role="group" aria-label="How well did you know it?" className="grid grid-cols-4 gap-2 sm:gap-3">
      {ORDER.map((r) => {
        const meta = RATING_META[r];
        return (
          <button
            key={r}
            type="button"
            onClick={() => onRate(r)}
            aria-label={`${meta.label}: see it again in ${intervals[r]}`}
            className={cx(
              'group flex min-h-[4.5rem] flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-1 py-2.5 font-display transition-[transform,border-color] active:scale-[0.97] sm:min-h-20',
              meta.tone,
            )}
          >
            <span className="text-[1rem] font-extrabold sm:text-lg">{meta.label}</span>
            <span className="text-[0.8125rem] font-semibold opacity-85 tabular">{intervals[r]}</span>
            {keyHints ? <Kbd className="mt-0.5 hidden lg:inline-flex">{meta.key}</Kbd> : null}
          </button>
        );
      })}
    </div>
  );
}
