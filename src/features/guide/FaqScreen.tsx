import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowRight, BookOpen, MessageCircleQuestion, SearchX } from 'lucide-react';
import { loadFaq, manifest, useContent, type FaqItem } from '@/content';
import { EmptyArt, Mascot } from '@/graphics/art';
import { Accordion, Button, Card, EmptyState, ErrorState, FilterChips, Page, PageHeader, SearchInput, Skeleton } from '@/ui';
import { FAQ_CATEGORIES, categoryCounts, categoryLabel, faqAutoOpen, filterItems, flattenPacks, groupByCategory, matchSnippet, normalise, paragraphsOf, queryWords } from './logic';
import { FactsNote, FlipCardsArt, Highlight } from './parts';

const ALL = 'all';
const faqText = (f: FaqItem) => `${f.q} ${f.a}`;

/** `/guide/faq`: every question and answer, searchable, grouped by category chips. `?q=` and `?cat=` live in the URL. */
export function FaqScreen() {
  const [attempt, setAttempt] = useState(0);
  const { data, loading, error } = useContent(() => (manifest.faq.length > 0 ? loadFaq() : Promise.resolve([])), [attempt]);
  const items = useMemo(() => flattenPacks(data), [data]);
  const total = manifest.faq.reduce((n, p) => n + p.count, 0);

  return (
    <Page skill="guide" title="Questions and answers">
      <PageHeader
        back="/guide"
        backLabel="Guide"
        eyebrow="Guide"
        eyebrowIcon={MessageCircleQuestion}
        title="Questions and answers"
        subtitle={
          total > 0
            ? `${total} straight answers about booking, scores, results and every part of the test.`
            : 'Straight answers about booking, scores, results and every part of the test.'
        }
        art={<Mascot mood="think" size={176} className="h-auto w-full" />}
      />
      {loading ? (
        <FaqSkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={() => setAttempt((n) => n + 1)} back="/guide" backLabel="Back to the guide" />
      ) : items.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={160} />}
          title="The answers are on their way"
          body="Nimbus is still collecting the questions people ask most. The guide articles are ready to read."
          action={<Button to="/guide" iconRight={ArrowRight}>Browse the guide</Button>}
        />
      ) : (
        <FaqBody items={items} />
      )}
    </Page>
  );
}

function FaqBody({ items }: { items: FaqItem[] }) {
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
  const catParam = params.get('cat');

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setParams(next, { replace: true });
  };

  const matching = useMemo(() => filterItems(items, faqText, query, null), [items, query]);
  const counts = useMemo(() => categoryCounts(matching), [matching]);
  const groupsAll = useMemo(() => groupByCategory(items, FAQ_CATEGORIES), [items]);
  const category = catParam && groupsAll.some((g) => g.id === catParam) ? catParam : ALL;
  const results = useMemo(() => (category === ALL ? matching : matching.filter((f) => f.category === category)), [matching, category]);
  const groups = useMemo(() => groupByCategory(results, FAQ_CATEGORIES), [results]);

  const auto = useMemo(() => faqAutoOpen(results, query), [results, query]);
  const [openState, setOpenState] = useState<{ key: string; ids: string[] }>({ key: '', ids: [] });
  const stateKey = `${query}|${category}`;
  const openIds = openState.key === stateKey ? openState.ids : auto;

  const clear = () => {
    setTyped('');
    update({ q: null, cat: null });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10">
      <div className="min-w-0">
        <SearchInput
          size="lg"
          label="Search the answers"
          placeholder={`Search ${items.length} answers, e.g. “results” or “calculator”`}
          value={typed}
          onChange={setTyped}
          onSearch={(value) => update({ q: value.trim() || null })}
        />
        <FilterChips<string>
          className="mt-3"
          bleed
          label="Choose a topic"
          options={[
            { value: ALL, label: 'All', count: matching.length },
            ...groupsAll.map((g) => ({ value: g.id, label: g.label, count: counts[g.id] ?? 0, disabled: query !== '' && !counts[g.id] && g.id !== category })),
          ]}
          value={category}
          onChange={(value) => update({ cat: value === ALL ? null : value })}
        />

        <p className="mt-5 mb-4 text-[0.9375rem] font-semibold text-muted" aria-live="polite">
          {query ? (
            <>
              {results.length === 0 ? 'No answers match ' : `${results.length} ${results.length === 1 ? 'answer matches' : 'answers match'} `}
              <span className="text-ink">“{query}”</span>
            </>
          ) : (
            `${results.length} ${results.length === 1 ? 'question' : 'questions'}. Tap one to see the answer.`
          )}
        </p>

        {results.length === 0 ? (
          <EmptyState
            art={<EmptyArt kind="no-results" size={150} />}
            title={category !== ALL && matching.length > 0 ? `Nothing in ${categoryLabel(category, FAQ_CATEGORIES)} for that` : 'No answer for that yet'}
            body={
              category !== ALL && matching.length > 0
                ? 'Other topics do have answers that match.'
                : 'Try a shorter word, such as “booking”, “band” or “retake”, or look through the guide articles.'
            }
            action={
              category !== ALL && matching.length > 0 ? (
                <Button iconRight={ArrowRight} onClick={() => update({ cat: null })}>
                  See {matching.length} in all topics
                </Button>
              ) : (
                <Button variant="soft" icon={SearchX} onClick={clear}>Clear search</Button>
              )
            }
          />
        ) : (
          <div className="space-y-8">
            {groups.map((g) => (
              <section key={g.id} aria-labelledby={`faq-${g.id}`}>
                <h2 id={`faq-${g.id}`} className="mb-3 flex items-center gap-2 font-display text-lg font-extrabold tracking-tight text-ink">
                  <span aria-hidden="true" className="size-2.5 rounded-full bg-skill" />
                  {g.label}
                  <span className="tabular text-sm font-bold text-muted">{g.items.length}</span>
                </h2>
                <Accordion
                  type="multiple"
                  headingLevel="h3"
                  open={openIds}
                  onOpenChange={(ids) => setOpenState({ key: stateKey, ids })}
                  items={g.items.map((f) => ({
                    id: f.id,
                    title: <FaqTitle item={f} query={query} open={openIds.includes(f.id)} />,
                    content: (
                      <div className="space-y-3 text-[0.9375rem] leading-relaxed text-ink">
                        {paragraphsOf(f.a).map((p, i) => (
                          <p key={i}>
                            <Highlight text={p} query={query} />
                          </p>
                        ))}
                      </div>
                    ),
                  }))}
                />
              </section>
            ))}
          </div>
        )}
        <FactsNote className="mt-10 max-w-2xl" />
      </div>

      <aside aria-label="More from the guide" className="space-y-4 lg:sticky lg:top-8 lg:self-start">
        <Card to="/guide/myths" padding="none" className="group flex items-center gap-4 p-4 sm:p-5 lg:flex-col lg:items-start">
          <div className="shrink-0 transition-transform duration-300 group-hover:-rotate-3">
            <FlipCardsArt />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">Myths vs facts</h2>
            <p className="mt-0.5 text-sm leading-relaxed text-muted">Things people believe about IELTS. Flip each card to bust it.</p>
            <p className="mt-2 inline-flex items-center gap-1 font-display text-sm font-bold text-skill-ink">
              Bust a myth
              <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
            </p>
          </div>
        </Card>
        <Card tone="soft" padding="sm" className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill-ink">
            <BookOpen className="size-5" />
          </span>
          <div className="min-w-0 text-sm">
            <p className="font-display font-bold text-ink">Want the full picture?</p>
            <p className="mt-0.5 text-muted">{manifest.articles.length > 0 ? `${manifest.articles.length} short articles` : 'Short articles'} explain each part of the test step by step.</p>
            <Button to="/guide" variant="ghost" size="sm" iconRight={ArrowRight} className="mt-2 -ml-3">
              Open the guide
            </Button>
          </div>
        </Card>
      </aside>
    </div>
  );
}

/** The question, plus (while closed) a highlighted excerpt of the answer when only the answer matched the search. */
function FaqTitle({ item, query, open }: { item: FaqItem; query: string; open: boolean }) {
  const words = queryWords(query);
  const inQuestion = words.length === 0 || words.every((w) => normalise(item.q).includes(w));
  const snippet = open || inQuestion ? null : matchSnippet(item.a, query, 56);
  return (
    <>
      <Highlight text={item.q} query={query} />
      {snippet ? (
        <span className="mt-1.5 block text-sm leading-relaxed font-normal text-muted">
          <Highlight text={snippet} query={query} />
        </span>
      ) : null}
    </>
  );
}

function FaqSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the answers" className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10">
      <div className="space-y-4">
        <Skeleton className="h-14 w-full rounded-2xl" />
        <div className="flex gap-2 overflow-hidden">
          {[72, 110, 96, 84, 120].map((w) => (
            <Skeleton key={w} className="h-10 shrink-0 rounded-full" style={{ width: w }} />
          ))}
        </div>
        <Skeleton className="mt-4 h-6 w-40" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-2xl" />
        ))}
      </div>
      <Skeleton className="hidden h-64 rounded-3xl lg:block" />
    </div>
  );
}
