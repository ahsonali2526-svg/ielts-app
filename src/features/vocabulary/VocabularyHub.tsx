import { useMemo, useState } from 'react';
import { BookA, ChevronDown } from 'lucide-react';
import { manifest } from '@/content';
import { EmptyArt, SkillArt } from '@/graphics/art';
import { Button, EmptyState, Page, PageHeader, SectionTitle } from '@/ui';
import { groupDecks, type DeckGroup } from './logic/categories';
import { deckProgress, learnedShare, suggestDeck, type DeckRow } from './logic/progress';
import { DeckCard } from './hub/DeckCard';
import { ExtraCards } from './hub/ExtraCards';
import { HubHero } from './hub/HubHero';
import { WordSearch } from './hub/WordSearch';
import { categoryIcon, plural, useDeckRows } from './parts';

/** `/vocabulary`: headline stats and the review call to action, word search, every deck by category, word games. */
export function VocabularyHub() {
  const decks = manifest.vocabDecks;
  const groups = useMemo(() => groupDecks(decks), [decks]);
  const ordered = useMemo(() => groups.flatMap((g) => g.decks), [groups]);
  const { rows } = useDeckRows();
  const suggested = useMemo(() => suggestDeck(ordered, rows), [ordered, rows]);
  const totalWords = decks.reduce((n, d) => n + d.count, 0);

  return (
    <Page skill="vocabulary" title="Vocabulary">
      <PageHeader
        eyebrow="Vocabulary"
        eyebrowIcon={BookA}
        title="Words that lift your band"
        subtitle={
          decks.length > 0
            ? `${plural(totalWords, 'word')} in ${plural(decks.length, 'deck')}, with examples, collocations and spaced repetition that brings each word back right before you forget it.`
            : 'Topic words, academic words, collocations and more, with spaced repetition.'
        }
        art={<SkillArt skill="vocabulary" size={150} className="h-auto w-full max-w-[150px]" />}
      />

      {decks.length === 0 ? (
        <>
          <EmptyState
            art={<EmptyArt kind="no-content" size={160} />}
            title="The word decks are on their way"
            body="Nimbus is still writing them. The word games below are ready to play."
            action={<Button to="/vocabulary/spelling">Try the spelling bee</Button>}
          />
          <div className="mt-8"><ExtraCards /></div>
        </>
      ) : (
        <>
          <HubHero suggested={suggested} totalWords={totalWords} />
          <WordSearch totalWords={totalWords} />

          <div id="vocab-decks" className="mt-10 scroll-mt-24 space-y-10 sm:mt-12 sm:space-y-12">
            {groups.map((group) => (
              <GroupSection key={group.category} group={group} rows={rows} />
            ))}
          </div>

          <section aria-labelledby="vocab-games" className="mt-12">
            <SectionTitle title={<span id="vocab-games">Word games</span>} subtitle="Quick rounds that fix the classic slips." />
            <ExtraCards />
          </section>
        </>
      )}
    </Page>
  );
}

const COLLAPSE_AT = 8;

function GroupSection({ group, rows }: { group: DeckGroup; rows: Map<string, DeckRow> }) {
  const Icon = categoryIcon(group.category);
  const tiles = group.category === 'topic' || group.decks.length > 6;
  const progress = group.decks.map((d) => deckProgress(rows, d.id, d.count));
  const learned = progress.reduce((n, p) => n + p.learned, 0);
  const share = learnedShare({ learned, total: group.words });
  const id = `vocab-group-${group.category}`;
  const [all, setAll] = useState(false);
  // Long groups show their first eight decks (decks with due cards first) until the learner asks for the rest.
  const order = group.decks.map((d, i) => ({ d, p: progress[i] ?? deckProgress(rows, d.id, d.count), i }));
  const sorted = [...order].sort((a, b) => Number(b.p.due > 0) - Number(a.p.due > 0) || a.i - b.i);
  const visible = all || sorted.length <= COLLAPSE_AT ? sorted : sorted.slice(0, COLLAPSE_AT);
  return (
    <section aria-labelledby={id}>
      <SectionTitle
        icon={Icon}
        title={<span id={id}>{group.meta.label}</span>}
        subtitle={`${group.meta.blurb} ${plural(group.words, 'word')}${learned > 0 ? `, ${Math.round(share * 100)}% learned` : ''}.`}
        count={group.decks.length}
      />
      <ul className={tiles ? 'grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4' : 'grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3'}>
        {visible.map(({ d, p }) => (
          <DeckCard key={d.id} deck={d} progress={p} variant={tiles ? 'tile' : 'card'} />
        ))}
      </ul>
      {visible.length < sorted.length ? (
        <div className="mt-4 flex justify-center">
          <Button variant="outline" iconRight={ChevronDown} onClick={() => setAll(true)}>
            Show all {group.decks.length} decks
          </Button>
        </div>
      ) : null}
    </section>
  );
}
