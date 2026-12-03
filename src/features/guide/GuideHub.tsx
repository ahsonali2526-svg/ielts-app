import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowRight, Compass, MessageCircleQuestion, SearchX } from 'lucide-react';
import { loadFaq, manifest, useContent, type ArticleEntry } from '@/content';
import { EmptyArt, Mascot } from '@/graphics/art';
import { useProgress } from '@/store';
import { Button, Card, EmptyState, FilterChips, Page, PageHeader, SearchInput, SectionTitle, SkillScope } from '@/ui';
import { buildShelves, countRead, filterItems, flattenPacks, formatMinutes, isRead, isShelfId, searchArticles, shelfDef, shelfIdFor, type ShelfId } from './logic';
import { ArticleCard, FactsNote } from './parts';
import { ExtraCards, TipOfTheDay } from './hub/Extras';
import { ShelfRow } from './hub/ShelfRow';
import { StartHere } from './hub/StartHere';

type ShelfFilter = ShelfId | 'all';

/** `/guide`: start here, the FAQ and myths doorways, search, and one illustrated shelf per section. */
export function GuideHub() {
  const articles = manifest.articles;
  const shelves = useMemo(() => buildShelves(articles), [articles]);
  const done = useProgress((s) => s.done);
  const [params, setParams] = useSearchParams();
  const urlQuery = params.get('q') ?? '';
  const [typed, setTyped] = useState(urlQuery);
  // Follow the URL when it changes from outside the box (back button, a deep link): adjust state while rendering.
  const [seenQuery, setSeenQuery] = useState(urlQuery);
  if (urlQuery !== seenQuery) {
    setSeenQuery(urlQuery);
    if (urlQuery.trim() !== typed.trim()) setTyped(urlQuery);
  }
  const query = urlQuery.trim();
  const shelfParam = params.get('shelf');
  const filter: ShelfFilter = isShelfId(shelfParam) && shelves.some((s) => s.id === shelfParam) ? shelfParam : 'all';

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const results = useMemo(() => (query ? searchArticles(articles, query) : []), [articles, query]);
  const totalMinutes = shelves.reduce((n, s) => n + s.minutes, 0);
  const readCount = countRead(articles, done);

  return (
    <Page skill="guide" title="Guide">
      <PageHeader
        eyebrow="Guide"
        eyebrowIcon={Compass}
        title="Know the test, beat the nerves"
        subtitle={
          articles.length > 0
            ? `${articles.length} short articles from the test format to test day, written in plain English. Read one a day and nothing will surprise you.`
            : 'Short, plain-English articles about every part of the test.'
        }
        art={<Mascot mood="read" size={176} className="h-auto w-full" />}
      />

      {articles.length === 0 ? (
        <>
          <EmptyState
            art={<EmptyArt kind="no-content" size={160} />}
            title="The guide is on its way"
            body="Nimbus is still writing the articles. In the meantime, the answers and myths are ready to explore."
            action={<Button to="/guide/faq" iconRight={ArrowRight}>Open the questions</Button>}
          />
          <ExtraCards className="mt-6 sm:grid-cols-2" />
        </>
      ) : (
        <>
          <StartHere articles={articles} />
          <ExtraCards className="mt-4 sm:grid-cols-2 lg:mt-5 lg:gap-5" />
          <TipOfTheDay className="mt-4 lg:mt-5" />

          <section aria-labelledby="guide-library" className="mt-10 sm:mt-12">
            <SectionTitle
              title={<span id="guide-library">The library</span>}
              subtitle={`${articles.length} articles · ${formatMinutes(totalMinutes)} of reading · ${readCount} read`}
            />
            <SearchInput
              size="lg"
              label="Search the guide"
              placeholder={`Search ${articles.length} articles`}
              value={typed}
              onChange={setTyped}
              onSearch={(value) => update({ q: value.trim() || null })}
            />
            {query ? null : (
              <FilterChips<ShelfFilter>
                className="mt-3"
                bleed
                label="Choose a section"
                options={[{ value: 'all', label: 'All', count: articles.length }, ...shelves.map((s) => ({ value: s.id, label: s.label, count: s.articles.length }))]}
                value={filter}
                onChange={(value) => update({ shelf: value === 'all' ? null : value })}
              />
            )}
          </section>

          {query ? (
            <SearchResults query={query} results={results} done={done} onClear={() => { setTyped(''); update({ q: null }); }} />
          ) : (
            <div className="mt-6 space-y-9 sm:space-y-11">
              {shelves
                .filter((s) => filter === 'all' || s.id === filter)
                .map((s) => (
                  <ShelfRow key={s.id} shelf={s} layout={filter === 'all' ? 'row' : 'grid'} />
                ))}
            </div>
          )}
        </>
      )}

      <FactsNote className="mt-12 max-w-2xl" />
    </Page>
  );
}

interface SearchResultsProps {
  query: string;
  results: ArticleEntry[];
  done: Readonly<Record<string, number>>;
  onClear: () => void;
}

/** Matching articles in a grid, each in its shelf's colour, plus a pointer to matching FAQ answers. */
function SearchResults({ query, results, done, onClear }: SearchResultsProps) {
  const faq = useContent(() => (manifest.faq.length > 0 ? loadFaq() : Promise.resolve([])), []);
  const faqHits = useMemo(() => filterItems(flattenPacks(faq.data), (f) => `${f.q} ${f.a}`, query, null).length, [faq.data, query]);
  const faqLink = `/guide/faq?q=${encodeURIComponent(query)}`;

  return (
    <div className="mt-6" aria-live="polite">
      <p className="mb-4 text-[0.9375rem] font-semibold text-muted">
        {results.length === 0 ? 'No articles match ' : `${results.length} ${results.length === 1 ? 'article matches' : 'articles match'} `}
        <span className="text-ink">“{query}”</span>
      </p>
      {results.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {results.map((a) => {
            const shelf = shelfDef(shelfIdFor(a.section));
            return (
              <SkillScope as="li" key={a.id} skill={shelf.skill}>
                <ArticleCard article={a} eyebrow={shelf.label} read={isRead(done, a.id)} query={query} />
              </SkillScope>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          art={<EmptyArt kind="no-results" size={150} />}
          title="Nothing on the shelves for that"
          body={faqHits > 0 ? 'The questions and answers do mention it, though.' : 'Try a shorter word, such as “essay”, “map” or “band”.'}
          action={
            faqHits > 0 ? (
              <Button to={faqLink} iconRight={ArrowRight}>See {faqHits} {faqHits === 1 ? 'answer' : 'answers'}</Button>
            ) : (
              <Button variant="soft" icon={SearchX} onClick={onClear}>Clear search</Button>
            )
          }
        />
      )}
      {results.length > 0 && faqHits > 0 ? (
        <Card to={faqLink} tone="skill" padding="sm" className="mt-4 flex items-center gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill-ink ring-1 ring-skill/20">
            <MessageCircleQuestion className="size-5" />
          </span>
          <span className="min-w-0 flex-1 text-[0.9375rem] text-ink">
            <strong className="font-display font-bold">{faqHits} {faqHits === 1 ? 'answer' : 'answers'}</strong> in Questions and answers also {faqHits === 1 ? 'mentions' : 'mention'} “{query}”.
          </span>
          <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-skill-ink" />
        </Card>
      ) : null}
    </div>
  );
}
