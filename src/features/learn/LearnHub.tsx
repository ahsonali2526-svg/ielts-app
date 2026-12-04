/**
 * Route `/learn`: one place for everything you learn rather than practise. Words (decks and today's flashcards),
 * grammar (lessons and common mistakes), mistakes and tricky words, strategy lessons for each question type, and
 * the word games with the daily challenge first. Every card links to the existing screen, with live counts.
 */
import { useMemo } from 'react';
import {
  ArrowLeftRight, ArrowRight, BookOpenCheck, CalendarClock, Gamepad2, GraduationCap, Layers, Link2, NotebookPen, Replace,
  SpellCheck2, TriangleAlert, Trophy, type LucideIcon,
} from 'lucide-react';
import { manifest } from '@/content';
import { Mascot } from '@/graphics/art';
import { dayKey } from '@/lib/dates';
import { useProgress, useSrsSummary } from '@/store';
import { Badge, Button, Card, Page, PageHeader, SectionTitle, SKILL_META, SkillScope, cx, type SkillScopeKey } from '@/ui';
import { hasContent } from '@/features/games/content';
import { DAILY_ID, todaysDaily } from '@/features/games/logic/daily';
import { gameRecord } from '@/features/games/logic/records';
import { GAMES } from '@/features/games/meta';
import { hubStats } from '@/features/grammar/logic';
import { ArticleCard } from '@/features/guide/parts';
import { gamesInHubOrder, linkingDecks, plural, strategyGroups, strategyRead, sumCounts } from './logic';

/* ------------------------------------------------------------------ door card */

interface DoorProps {
  to: string | undefined;
  title: string;
  blurb: string;
  /** Live count shown as a badge ("24 pairs"); null shows "Coming soon". */
  badge: string | null;
  icon: LucideIcon;
  scope: SkillScopeKey;
  /** Optional second line under the blurb, e.g. "3 open". */
  note?: string;
}

function Door({ to, title, blurb, badge, icon: Icon, scope, note }: DoorProps) {
  const ready = badge !== null && to !== undefined;
  return (
    <SkillScope skill={scope} as="li" className="list-none">
      <Card to={ready ? to : undefined} padding="none" className={cx('group flex h-full flex-col gap-3 p-4 sm:p-5', !ready && 'opacity-70')}>
        <div className="flex items-center justify-between gap-3">
          <span aria-hidden="true" className="grid size-11 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),inset_0_-3px_0_rgb(0_0_0/0.14)]">
            <Icon className="size-[1.375rem]" strokeWidth={2.2} />
          </span>
          {badge !== null ? (
            <Badge tone="skill" size="sm" className="tabular">{badge}</Badge>
          ) : (
            <Badge tone="neutral" size="sm">Coming soon</Badge>
          )}
        </div>
        <div className="min-w-0">
          <h3 className="flex items-center gap-1.5 font-display text-lg font-extrabold tracking-tight text-ink">
            {title}
            {ready ? <ArrowRight aria-hidden="true" className="size-4 text-skill-ink transition-transform group-hover:translate-x-0.5" /> : null}
          </h3>
          <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">{blurb}</p>
          {note ? <p className="mt-1.5 text-sm font-semibold text-skill-ink">{note}</p> : null}
        </div>
      </Card>
    </SkillScope>
  );
}

/* ------------------------------------------------------------------ words */

function WordsSection() {
  const summary = useSrsSummary();
  const decks = manifest.vocabDecks;
  const totalWords = sumCounts(decks);
  const learned = summary.review + summary.mastered;
  const due = summary.due;

  return (
    <SkillScope skill="vocabulary" as="section" aria-labelledby="learn-words">
      <SectionTitle
        icon={SKILL_META.vocabulary.icon}
        title={<span id="learn-words">Words</span>}
        subtitle="Vocabulary decks and flashcards that come back right before you forget them."
        action={{ label: 'All decks', to: '/vocabulary' }}
      />
      <Card padding="none" className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-br from-skill-soft via-transparent to-transparent" />
        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <dl className="grid grid-cols-3 gap-2 sm:gap-4">
            <MiniStat icon={Layers} label="Decks" value={decks.length} />
            <MiniStat icon={Trophy} label="Learned" value={learned} />
            <MiniStat icon={CalendarClock} label="Due today" value={due} highlight={due > 0} />
          </dl>
          <div className="flex flex-col gap-2 sm:items-end">
            {due > 0 ? (
              <Button to="/vocabulary/review" size="lg" iconRight={ArrowRight}>
                Review {due.toLocaleString('en-GB')} due
              </Button>
            ) : (
              <Button to="/vocabulary" size="lg" variant="soft" iconRight={ArrowRight}>
                {summary.total === 0 ? 'Learn your first words' : 'Learn new words'}
              </Button>
            )}
            <p className="text-sm text-muted">
              {due > 0 ? 'A few minutes now keeps every word fresh.' : totalWords > 0 ? `All caught up. ${plural(totalWords, 'word')} to explore.` : 'The word decks are on their way.'}
            </p>
          </div>
        </div>
      </Card>
    </SkillScope>
  );
}

function MiniStat({ icon: Icon, label, value, highlight }: { icon: LucideIcon; label: string; value: number; highlight?: boolean }) {
  return (
    <div className={cx('min-w-[5.5rem] rounded-2xl border p-3', highlight ? 'border-skill/40 bg-skill-soft' : 'border-line bg-surface')}>
      <dt className="flex items-center gap-1.5 text-[0.8125rem] font-semibold text-muted">
        <Icon aria-hidden="true" className="size-4 shrink-0 text-skill" />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="mt-1 font-display text-2xl font-extrabold leading-none tracking-tight text-ink tabular sm:text-3xl">{value.toLocaleString('en-GB')}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ grammar */

function GrammarSection() {
  const best = useProgress((s) => s.best);
  const lessons = manifest.grammar;
  const stats = useMemo(() => hubStats(lessons, best), [lessons, best]);
  const mistakeCount = sumCounts(manifest.mistakes);
  return (
    <section aria-labelledby="learn-grammar">
      <SectionTitle
        icon={SKILL_META.grammar.icon}
        title={<span id="learn-grammar">Grammar</span>}
        subtitle="Short lessons with exercises, and the slips that cost marks."
        action={{ label: 'All lessons', to: '/grammar' }}
      />
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <Door
          to="/grammar"
          title="Grammar lessons"
          blurb="From the basics to Band 8 structures. Read, practise, then see your score."
          badge={lessons.length > 0 ? `${stats.completed} of ${lessons.length} done` : null}
          note={stats.exercises > 0 ? `${plural(stats.exercises, 'exercise')} to practise` : undefined}
          icon={BookOpenCheck}
          scope="grammar"
        />
        <Door
          to="/grammar/mistakes"
          title="Common mistakes"
          blurb="Spot and fix the errors examiners see most, in quick-fire rounds."
          badge={mistakeCount > 0 ? plural(mistakeCount, 'sentence') : null}
          icon={TriangleAlert}
          scope="mock"
        />
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ mistakes and tricky words */

function TrickyWordsSection() {
  const log = useProgress((s) => s.mistakes);
  const open = useMemo(() => log.filter((m) => !m.resolved).length, [log]);
  const confused = sumCounts(manifest.confused);
  const spelling = sumCounts(manifest.spelling);
  const paraphrase = sumCounts(manifest.paraphrase);
  const linking = linkingDecks(manifest.vocabDecks);
  return (
    <section aria-labelledby="learn-tricky">
      <SectionTitle title={<span id="learn-tricky">Mistakes and confused words</span>} subtitle="Fix your own slips and the words that trip everyone up." />
      <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        <Door
          to="/progress?tab=mistakes"
          title="Your mistakes"
          blurb="Every answer you got wrong, ready to try again until it sticks."
          badge={open > 0 ? `${open.toLocaleString('en-GB')} to fix` : 'All clear'}
          icon={NotebookPen}
          scope="brand"
        />
        <Door
          to="/vocabulary/confused"
          title="Confused words"
          blurb="Affect or effect? Sort out the pairs that trip everyone up."
          badge={confused > 0 ? plural(confused, 'pair') : null}
          icon={ArrowLeftRight}
          scope="games"
        />
        <Door
          to="/vocabulary/spelling"
          title="Spelling"
          blurb="Hear a word, type it, see exactly where it went wrong."
          badge={spelling > 0 ? plural(spelling, 'word') : null}
          icon={SpellCheck2}
          scope="speaking"
        />
        <Door
          to="/vocabulary/paraphrase"
          title="Paraphrasing"
          blurb="Say the same thing in new words, the core Reading and Writing skill."
          badge={paraphrase > 0 ? plural(paraphrase, 'sentence') : null}
          icon={Replace}
          scope="reading"
        />
        <Door
          to={linking.first ? `/vocabulary/deck/${encodeURIComponent(linking.first.id)}` : undefined}
          title="Linking words"
          blurb="Connect ideas clearly in essays and answers: however, therefore, whereas."
          badge={linking.words > 0 ? plural(linking.words, 'word') : null}
          icon={Link2}
          scope="guide"
        />
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ strategy */

function StrategySection() {
  const done = useProgress((s) => s.done);
  const groups = useMemo(() => strategyGroups(manifest.articles), []);
  const { read, total } = strategyRead(groups, done);
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby="learn-strategy">
      <SectionTitle
        icon={SKILL_META.guide.icon}
        title={<span id="learn-strategy">Strategy lessons</span>}
        subtitle={`How to handle every question type. ${read} of ${total} read.`}
        action={{ label: 'Full guide', to: '/guide' }}
      />
      <div className="space-y-6">
        {groups.map((group) => (
          <SkillScope key={group.skill} skill={group.scope} as="div" aria-labelledby={`learn-strategy-${group.skill}`}>
            <h3 id={`learn-strategy-${group.skill}`} className="mb-2.5 font-display text-base font-extrabold text-skill-ink">
              {group.label}
            </h3>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.articles.map((article, i) => (
                <li key={article.id} className="list-none">
                  <ArticleCard article={article} number={i + 1} read={done[`guide/${article.id}`] !== undefined} headingLevel="h4" />
                </li>
              ))}
            </ul>
          </SkillScope>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ games */

function GamesSection() {
  const attempts = useProgress((s) => s.attempts);
  const best = useProgress((s) => s.best);
  const today = useMemo(() => dayKey(), []);
  const dailyDone = todaysDaily(attempts, today, dayKey);
  const games = gamesInHubOrder(GAMES, DAILY_ID);
  return (
    <section aria-labelledby="learn-games">
      <SectionTitle
        icon={SKILL_META.games.icon}
        title={<span id="learn-games">Word games</span>}
        subtitle="Quick rounds that make new words and grammar stick."
        action={{ label: 'All games', to: '/games' }}
      />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {games.map((game) => {
          const ready = hasContent(game.needs);
          const daily = game.id === DAILY_ID;
          const record = gameRecord(game.id, attempts, best);
          const badge = !ready ? null : daily ? (dailyDone ? 'Done today' : 'New today') : record.plays > 0 ? `${plural(record.plays, 'round')} played` : game.length;
          return (
            <Door
              key={game.id}
              to={`/games/${game.id}`}
              title={game.title}
              blurb={game.blurb}
              badge={badge}
              icon={daily ? CalendarClock : Gamepad2}
              scope={game.scope}
              note={game.trains}
            />
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ screen */

export function LearnHub() {
  return (
    <Page title="Learn">
      <PageHeader
        eyebrow="Learn"
        eyebrowIcon={GraduationCap}
        title="Learn the language behind your band"
        subtitle="Words, grammar, the mistakes that cost marks, strategy for every question type and quick word games, all in one place."
        art={<Mascot mood="read" size={150} className="h-auto w-full max-w-[150px]" />}
      />
      <div className="space-y-10 sm:space-y-12">
        <WordsSection />
        <GrammarSection />
        <TrickyWordsSection />
        <StrategySection />
        <GamesSection />
      </div>
    </Page>
  );
}
