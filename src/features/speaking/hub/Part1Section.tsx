/**
 * The hub's Part 1 shelf: the opening frames first (examiners nearly always start with one), then every everyday
 * topic, with a search box and "show all". Each tile has its own pictogram and a tick once practised.
 */
import { useMemo, useState } from 'react';
import { ChevronDown, CircleCheck, MessagesSquare, SearchX, Star } from 'lucide-react';
import { manifest, type Part1Entry } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { useProgress } from '@/store';
import { Badge, Button, Card, EmptyState, SearchInput, SectionTitle } from '@/ui';
import { TopicTile } from '../components/TopicTile';
import { filterPart1, sortPart1 } from '../logic/topics';
import { plural } from '../logic/session';

const FIRST_SHOWN = 12;

export function Part1Section() {
  const entries = useMemo(() => sortPart1(manifest.part1), []);
  const best = useProgress((s) => s.best);
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const found = useMemo(() => filterPart1(entries, query), [entries, query]);
  const core = found.filter((e) => e.frame === 'core');
  const general = found.filter((e) => e.frame !== 'core');
  const searching = query.trim().length > 0;
  const shownGeneral = all || searching ? general : general.slice(0, FIRST_SHOWN);
  const practised = entries.filter((e) => best[`speaking/${e.id}`]).length;

  return (
    <section aria-labelledby="sp-part1" className="mt-10 sm:mt-12">
      <SectionTitle
        icon={MessagesSquare}
        title={<span id="sp-part1">Part 1: everyday topics</span>}
        subtitle={entries.length > 0 ? `${plural(entries.length, 'topic')} · ${practised} practised · one question at a time, out loud` : undefined}
      />
      {entries.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={140} />}
          title="Part 1 topics are on their way"
          body="Nimbus is still writing the questions. Try the pronunciation lab meanwhile."
          action={<Button to="/speaking/pronunciation">Open the lab</Button>}
        />
      ) : (
        <>
          <SearchInput label="Search Part 1 topics" placeholder={`Search ${entries.length} topics, such as music or sleep`} value={query} onChange={setQuery} className="max-w-xl" />
          {found.length === 0 ? (
            <EmptyState
              className="mt-4"
              compact
              art={<EmptyArt kind="no-results" size={110} />}
              title={`No topic called “${query.trim()}”`}
              body="Try a shorter word, such as food, home or phone."
              action={<Button variant="soft" icon={SearchX} onClick={() => setQuery('')}>Clear search</Button>}
            />
          ) : null}
          {core.length > 0 ? (
            <>
              <h3 className="mt-5 mb-2.5 flex items-center gap-2 font-display text-sm font-extrabold tracking-wide text-skill-ink uppercase">
                <Star aria-hidden="true" className="size-4" /> Start here: the opening questions
              </h3>
              <TopicGrid entries={core} best={best} highlight />
            </>
          ) : null}
          {general.length > 0 ? (
            <>
              <h3 className="mt-6 mb-2.5 font-display text-sm font-extrabold tracking-wide text-muted uppercase">Everyday topics</h3>
              <TopicGrid entries={shownGeneral} best={best} />
              {!searching && general.length > FIRST_SHOWN ? (
                <div className="mt-4 flex justify-center">
                  <Button variant="soft" iconRight={ChevronDown} onClick={() => setAll((v) => !v)} aria-expanded={all}>
                    {all ? 'Show fewer' : `Show all ${general.length} topics`}
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}
        </>
      )}
    </section>
  );
}

function TopicGrid({ entries, best, highlight = false }: { entries: readonly Part1Entry[]; best: Readonly<Record<string, unknown>>; highlight?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {entries.map((e, i) => {
        const done = Boolean(best[`speaking/${e.id}`]);
        return (
          <li key={e.id} className="animate-rise" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
            <Card to={`/speaking/part1/${e.id}`} padding="none" tone={highlight ? 'skill' : 'surface'} className="flex h-full items-center gap-3 p-3 sm:p-3.5">
              <TopicTile id={e.id} topic={e.topic} size={46} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block line-clamp-2 font-display text-[0.9375rem] font-bold leading-snug text-ink">{e.topic}</span>
                <span className="text-[0.8125rem] text-muted">{plural(e.questions, 'question')}</span>
              </span>
              {done ? (
                <Badge size="sm" tone="good" icon={CircleCheck} className="shrink-0 max-sm:px-1.5">
                  <span className="max-sm:sr-only">Done</span>
                </Badge>
              ) : null}
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
