/**
 * The learner's spelling over the right one, letter by letter, with the differences marked (colour plus an
 * underline or strike, so colour is never the only signal).
 */
import { alignSpelling } from '../logic/spelling';
import { cx } from '@/ui';

export function LetterDiff({ given, word }: { given: string; word: string }) {
  const { target, given: typed } = alignSpelling(given, word);
  return (
    <div className="space-y-2">
      <p className="sr-only">You wrote {given}. The right spelling is {word}.</p>
      <Row label="You wrote" letters={typed} mode="given" />
      <Row label="Correct" letters={target} mode="target" />
    </div>
  );
}

function Row({ label, letters, mode }: { label: string; letters: { ch: string; ok: boolean }[]; mode: 'given' | 'target' }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
      <span className="shrink-0 text-[0.8125rem] font-semibold text-muted sm:w-20">{label}</span>
      <span className="flex flex-wrap gap-0.5 font-display text-lg font-bold sm:text-2xl sm:tracking-wide">
        {letters.map((l, i) => (
          <span
            key={i}
            className={cx(
              'grid min-w-[0.85em] place-items-center rounded px-px sm:min-w-[1.1em] sm:rounded-md sm:px-0.5',
              l.ch === ' ' && 'min-w-[0.6em]',
              l.ok ? 'text-ink' : mode === 'target' ? 'bg-good-soft text-good-ink underline decoration-2 underline-offset-4' : 'bg-bad-soft text-bad-ink line-through decoration-2',
            )}
          >
            {l.ch === ' ' ? ' ' : l.ch}
          </span>
        ))}
      </span>
    </div>
  );
}
