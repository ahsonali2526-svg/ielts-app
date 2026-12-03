/**
 * The deck's full word list with search, band / saved filter and sort. Rows expand in place.
 */
import { useCallback, useMemo, useState } from 'react';
import { SearchX } from 'lucide-react';
import type { VocabItem } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { useProgress, useSrs } from '@/store';
import { Button, EmptyState, FilterChips, SearchInput, Select } from '@/ui';
import { wordStage } from '../logic/progress';
import { bandCounts, filterWords, WORD_SORTS, type BandFilter, type WordSort } from '../logic/wordList';
import { bookmarkKey, plural, savedIds } from '../parts';
import { WordRow } from './WordRow';

const PAGE = 50;

interface WordListProps {
  deckId: string;
  items: readonly VocabItem[];
  now: number;
  /** Word to open and scroll to (from ?word=). */
  initialWord?: string | null;
}

export function WordList({ deckId, items, now, initialWord }: WordListProps) {
  const cards = useSrs((s) => s.cards);
  const bookmarks = useProgress((s) => s.bookmarks);
  const toggleBookmark = useProgress((s) => s.toggleBookmark);
  const saved = useMemo(() => savedIds(bookmarks, deckId), [bookmarks, deckId]);
  const counts = useMemo(() => bandCounts(items), [items]);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<BandFilter>('all');
  const [sort, setSort] = useState<WordSort>('deck');
  const [open, setOpen] = useState<Set<string>>(() => new Set(initialWord ? [initialWord] : []));
  const [limit, setLimit] = useState(() => {
    const at = initialWord ? items.findIndex((i) => i.id === initialWord) : -1;
    return Math.max(PAGE, at + 10);
  });

  const list = useMemo(() => filterWords(items, { query, filter, sort, cards, deckId, saved, now }), [items, query, filter, sort, cards, deckId, saved, now]);

  const onToggle = useCallback((id: string) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const onSave = useCallback((id: string) => toggleBookmark(bookmarkKey(deckId, id)), [toggleBookmark, deckId]);

  const bandOptions = (['5', '6', '7', '8'] as const).filter((b) => counts[b] > 0).map((b) => ({ value: b, label: `Band ${b}`, count: counts[b] }));
  const options: { value: BandFilter; label: string; count?: number }[] = [
    { value: 'all', label: 'All', count: items.length },
    ...(saved.size > 0 || filter === 'saved' ? [{ value: 'saved' as const, label: 'Saved', count: saved.size }] : []),
    ...bandOptions,
  ];
  const filtered = query.trim() !== '' || filter !== 'all';

  return (
    <section aria-labelledby="deck-words" className="mt-10">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h2 id="deck-words" className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">Every word</h2>
        <p className="text-sm text-muted tabular" aria-live="polite">{filtered ? `${list.length} of ${plural(items.length, 'word')}` : plural(items.length, 'word')}</p>
      </div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput className="lg:flex-1" label="Search this deck" placeholder="Search words, meanings or collocations" value={query} onChange={setQuery} onSearch={setQuery} debounce={120} />
        <Select<WordSort> aria-label="Sort words" options={WORD_SORTS.map((s) => ({ value: s.value, label: s.label }))} value={sort} onValueChange={setSort} className="lg:w-64" />
      </div>
      <FilterChips<BandFilter> className="mt-3" bleed label="Filter by band" options={options} value={filter} onChange={setFilter} />

      {list.length === 0 ? (
        <EmptyState
          className="mt-6"
          compact
          art={<EmptyArt kind="no-results" size={140} />}
          title={filter === 'saved' && !query ? 'No saved words yet' : 'No words match'}
          body={filter === 'saved' && !query ? 'Open a word and tap the bookmark to keep it here.' : 'Try a shorter search or another band.'}
          action={<Button variant="soft" icon={SearchX} onClick={() => { setQuery(''); setFilter('all'); }}>Show every word</Button>}
        />
      ) : (
        <ul className="mt-4 flex flex-col gap-2.5">
          {list.slice(0, limit).map((item) => (
            <WordRow
              key={item.id}
              item={item}
              stage={wordStage(cards[`${deckId}/${item.id}`], now)}
              open={open.has(item.id)}
              saved={saved.has(item.id)}
              onToggle={onToggle}
              onSave={onSave}
              focus={item.id === initialWord}
            />
          ))}
        </ul>
      )}
      {list.length > limit ? (
        <div className="mt-5 flex justify-center">
          <Button variant="outline" onClick={() => setLimit((n) => n + PAGE)}>Show {Math.min(PAGE, list.length - limit)} more</Button>
        </div>
      ) : null}
    </section>
  );
}
