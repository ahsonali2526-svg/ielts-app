/** Browse the mistake bank: search, a topic filter and wrong / right / why cards, shown in pages of 24. */
import { useMemo, useState } from 'react';
import { ChevronDown, SearchX } from 'lucide-react';
import type { MistakeItem } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { Button, EmptyState, SearchInput } from '@/ui';
import { categoryLabel, filterMistakes } from '../logic';
import { MistakeCard } from '../lesson/LessonBody';

const PAGE = 24;

export function Browse({ items, category, openIds }: { items: readonly MistakeItem[]; category: string | null; openIds: ReadonlySet<string> }) {
  const [typed, setTyped] = useState('');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  // A new topic starts from the first page again.
  const [shownFor, setShownFor] = useState(category);
  if (shownFor !== category) {
    setShownFor(category);
    setShown(PAGE);
  }
  const list = useMemo(() => filterMistakes(items, category, query), [items, category, query]);
  // Your own open slips first: they are the ones worth reading again.
  const sorted = useMemo(() => [...list].sort((a, b) => Number(openIds.has(b.id)) - Number(openIds.has(a.id))), [list, openIds]);
  const visible = sorted.slice(0, shown);

  return (
    <div>
      <SearchInput
        size="lg"
        label="Search the mistakes"
        placeholder={`Search ${items.length} mistakes`}
        value={typed}
        onChange={setTyped}
        onSearch={(q) => {
          setQuery(q.trim());
          setShown(PAGE);
        }}
      />
      <p className="mt-4 text-[0.9375rem] font-semibold text-muted" aria-live="polite">
        {list.length} {list.length === 1 ? 'mistake' : 'mistakes'}
        {category ? ` in ${categoryLabel(category)}` : ''}
        {query ? ` matching “${query}”` : ''}
      </p>
      {list.length === 0 ? (
        <EmptyState
          className="mt-4"
          art={<EmptyArt kind="no-results" size={150} />}
          title="No mistakes match"
          body="Try a shorter word or another topic."
          action={
            <Button variant="soft" icon={SearchX} onClick={() => {
              setTyped('');
              setQuery('');
              setShown(PAGE);
            }}>
              Clear search
            </Button>
          }
        />
      ) : (
        <>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {visible.map((m) => (
              <li key={m.id}>
                <MistakeCard wrong={m.wrong} right={m.right} why={m.why} label={openIds.has(m.id) ? `${categoryLabel(m.category)} · you missed this` : categoryLabel(m.category)} />
              </li>
            ))}
          </ul>
          {sorted.length > shown ? (
            <div className="mt-6 flex justify-center">
              <Button variant="outline" icon={ChevronDown} onClick={() => setShown((n) => n + PAGE)}>
                Show more ({sorted.length - shown} left)
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
