/**
 * Search every word in every deck. The decks load on the first search (one lazy chunk per deck, cached), so the
 * hub itself stays light.
 */
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, SearchX } from 'lucide-react';
import { loadAllDecks, type VocabDeck } from '@/content';
import { SpeakButton } from '@/engine/audio';
import { EmptyArt } from '@/graphics/art';
import { Badge, Button, Card, EmptyState, ErrorState, SearchInput, Skeleton, SkillScope } from '@/ui';
import { categoryMeta } from '../logic/categories';
import { searchWords, type WordHit } from '../logic/search';
import { deckHref, plural } from '../parts';

const PAGE = 12;

type LoadState = { status: 'idle' } | { status: 'loading' } | { status: 'ready'; decks: VocabDeck[] } | { status: 'error'; error: Error };

export function WordSearch({ totalWords }: { totalWords: number }) {
  const [query, setQuery] = useState('');
  const [typed, setTyped] = useState('');
  const [load, setLoad] = useState<LoadState>({ status: 'idle' });
  const [shown, setShown] = useState(PAGE);
  const started = useRef(false);

  const start = () => {
    if (started.current) return;
    started.current = true;
    setLoad({ status: 'loading' });
    loadAllDecks().then(
      (decks) => setLoad({ status: 'ready', decks }),
      (error: unknown) => {
        started.current = false;
        setLoad({ status: 'error', error: error instanceof Error ? error : new Error(String(error)) });
      },
    );
  };

  const onSearch = (value: string) => {
    const q = value.trim();
    setQuery(q);
    setShown(PAGE);
    if (q.length >= 2) start();
  };

  const hits = useMemo(() => (load.status === 'ready' ? searchWords(load.decks, query, 60) : []), [load, query]);
  const categoryOf = useMemo(() => new Map(load.status === 'ready' ? load.decks.map((d) => [d.id, d.category]) : []), [load]);

  return (
    <section aria-labelledby="vocab-search" className="mt-8">
      <h2 id="vocab-search" className="sr-only">Search all words</h2>
      <SearchInput
        size="lg"
        label="Search all words"
        placeholder={`Search ${plural(totalWords, 'word')}`}
        value={typed}
        onChange={(v) => {
          setTyped(v);
          if (v.trim().length >= 2) start();
        }}
        onSearch={onSearch}
      />
      {query.length >= 2 ? (
        <div className="mt-4" aria-live="polite">
          {load.status === 'loading' || load.status === 'idle' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="card" height={92} />)}
            </div>
          ) : load.status === 'error' ? (
            <ErrorState compact title="The words did not load" error={load.error} onRetry={start} />
          ) : hits.length === 0 ? (
            <EmptyState
              compact
              art={<EmptyArt kind="no-results" size={140} />}
              title={`No words match “${query}”`}
              body="Try the start of the word, such as “sustain” or “approx”."
              action={<Button variant="soft" icon={SearchX} onClick={() => { setTyped(''); onSearch(''); }}>Clear search</Button>}
            />
          ) : (
            <>
              <p className="mb-3 text-[0.9375rem] font-semibold text-muted">
                {hits.length >= 60 ? 'The best 60 matches' : plural(hits.length, 'match', 'matches')} for <span className="text-ink">“{query}”</span>
              </p>
              <ul className="grid gap-3 sm:grid-cols-2">
                {hits.slice(0, shown).map((hit) => (
                  <HitRow key={`${hit.deckId}/${hit.item.id}`} hit={hit} category={categoryOf.get(hit.deckId) ?? ''} />
                ))}
              </ul>
              {hits.length > shown ? (
                <div className="mt-4 flex justify-center">
                  <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>
                    Show more ({hits.length - shown})
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}

function HitRow({ hit, category }: { hit: WordHit; category: string }) {
  const { item } = hit;
  return (
    <SkillScope skill={categoryMeta(category).scope} as="li" className="list-none">
      <Card padding="none" className="flex h-full items-start gap-3 p-4">
        <SpeakButton text={item.term} size="sm" className="mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <Link to={deckHref(hit.deckId, item.id)} className="group rounded-lg outline-offset-4">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-[1.0625rem] font-extrabold tracking-tight text-ink group-hover:text-skill-ink">{item.term}</span>
              <span className="text-[0.8125rem] italic text-muted">{item.pos}</span>
            </span>
            <span className="mt-0.5 line-clamp-2 block text-[0.9375rem] leading-relaxed text-muted">{item.definition}</span>
            <span className="mt-1.5 inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-skill-ink">
              {hit.deckTitle}
              <ArrowRight aria-hidden="true" className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        </div>
        <Badge tone="neutral" size="sm" className="shrink-0 tabular">Band {item.band}</Badge>
      </Card>
    </SkillScope>
  );
}
