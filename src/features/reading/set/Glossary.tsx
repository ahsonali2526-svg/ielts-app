import { useId } from 'react';
import { BookMarked } from 'lucide-react';
import type { Term } from '@/content';

/** Definitions of technical words, set under the passage the way the real paper prints them. */
export function Glossary({ terms }: { terms: readonly Term[] }) {
  const id = useId();
  if (!terms.length) return null;
  return (
    <aside aria-labelledby={id} className="mt-10 rounded-2xl border border-line bg-surface-2 px-5 py-4 font-sans">
      <h3 id={id} className="flex items-center gap-2 text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-muted">
        <BookMarked aria-hidden="true" className="size-4 text-skill-ink" />
        Glossary
      </h3>
      <dl className="mt-3 space-y-2 text-[0.9375rem] leading-relaxed">
        {terms.map((t) => (
          <div key={t.term}>
            <dt className="inline font-bold text-ink">{t.term}</dt>
            <span aria-hidden="true" className="text-faint">
              {' · '}
            </span>
            <dd className="inline text-muted">{t.meaning}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
