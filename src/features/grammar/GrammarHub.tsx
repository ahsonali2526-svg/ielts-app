import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { manifest } from '@/content';
import { EmptyArt, SkillArt } from '@/graphics/art';
import { useProgress } from '@/store';
import { Button, EmptyState, FilterChips, Page, PageHeader, SectionTitle, SKILL_META } from '@/ui';
import { categoryOptions, groupByLevel, hubStats, lessonStatus, openGrammarMistakes, recommendNext } from './logic';
import { LEVEL_ICONS } from './meta';
import { LessonCard } from './hub/LessonCard';
import { MistakesDoor, ProgressPanel, RecommendedHero } from './hub/HubOverview';

/** `/grammar`: the recommended lesson, progress, the common-mistakes doorway, and every lesson by level. */
export function GrammarHub() {
  const lessons = manifest.grammar;
  const mistakeCount = useMemo(() => manifest.mistakes.reduce((n, p) => n + p.count, 0), []);
  const best = useProgress((s) => s.best);
  const done = useProgress((s) => s.done);
  const log = useProgress((s) => s.mistakes);
  const [params, setParams] = useSearchParams();

  const categories = useMemo(() => categoryOptions(lessons), [lessons]);
  const catParam = params.get('cat');
  const category = catParam && categories.some((c) => c.value === catParam) ? catParam : null;
  const stats = useMemo(() => hubStats(lessons, best), [lessons, best]);
  const rec = useMemo(() => recommendNext(lessons, best, done), [lessons, best, done]);
  const openMistakes = useMemo(() => openGrammarMistakes(log), [log]);
  const groups = useMemo(() => groupByLevel(category ? lessons.filter((l) => l.category === category) : lessons), [lessons, category]);

  const setCategory = (value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set('cat', value);
    else next.delete('cat');
    setParams(next, { replace: true });
  };

  return (
    <Page skill="grammar" title="Grammar">
      <PageHeader
        eyebrow="Grammar"
        eyebrowIcon={SKILL_META.grammar.icon}
        title="Grammar that lifts your band"
        subtitle={
          lessons.length > 0
            ? `${lessons.length} short lessons and ${stats.exercises.toLocaleString('en-GB')} practice questions, from the basics to Band 8 structures. Read, practise, then see your score.`
            : 'Short lessons with practice questions, from the basics to Band 8 structures.'
        }
        art={<SkillArt skill="grammar" size={168} className="h-auto w-full max-w-[168px]" />}
      />

      {lessons.length === 0 ? (
        <>
          <EmptyState
            art={<EmptyArt kind="no-content" size={160} />}
            title="Lessons are on their way"
            body="Nimbus is still writing the grammar lessons. The common mistakes are ready to practise."
            action={
              <Button to="/grammar/mistakes" iconRight={ArrowRight}>
                Practise common mistakes
              </Button>
            }
          />
          {mistakeCount > 0 ? <MistakesDoor count={mistakeCount} className="mt-6" /> : null}
        </>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-5">
            {rec ? <RecommendedHero rec={rec} /> : null}
            <ProgressPanel stats={stats} openMistakes={openMistakes} />
          </div>
          <MistakesDoor count={mistakeCount} className="mt-4 lg:mt-5" />

          <section aria-labelledby="grammar-lessons" className="mt-10 sm:mt-12">
            <SectionTitle title={<span id="grammar-lessons">All lessons</span>} subtitle="Pick a topic, or work through the levels in order." />
            <FilterChips<string>
              bleed
              label="Filter by topic"
              options={[{ value: 'all', label: 'All topics', count: lessons.length }, ...categories]}
              value={category ?? 'all'}
              onChange={(v) => setCategory(v === 'all' ? null : v)}
            />
            <div className="mt-6 space-y-10">
              {groups.map((g) => {
                const Icon = LEVEL_ICONS[g.level];
                const completed = g.entries.filter((e) => best[`grammar/${e.id}`]).length;
                return (
                  <section key={g.level} aria-labelledby={`level-${g.level}`}>
                    <SectionTitle
                      as="h3"
                      icon={Icon}
                      title={<span id={`level-${g.level}`}>{g.label}</span>}
                      subtitle={`${g.blurb} ${completed} of ${g.entries.length} practised.`}
                    />
                    <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                      {g.entries.map((e) => (
                        <li key={e.id} className="animate-rise">
                          <LessonCard entry={e} status={lessonStatus(e.id, best, done)} recommended={rec?.entry.id === e.id} />
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </section>
        </>
      )}
    </Page>
  );
}
