import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { BookOpen, Briefcase, GraduationCap, Home } from 'lucide-react';
import { manifest, type ReadingEntry } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { useProfile, useProgress } from '@/store';
import { Button, EmptyState, Page, PageHeader, Segmented } from '@/ui';
import { HubFiltersBar } from './hub/HubFilters';
import { HubIntro } from './hub/HubIntro';
import { SetCard } from './hub/SetCard';
import { TypeChips } from './hub/TypeChips';
import {
  activeFilterCount, clearFilters, filterChoices, filterSets, filtersToParams, groupByTest, guideArticleFor, hubStats, moduleLabel, nextUp,
  parseFilters, progressKey, setsForModule, setStatus, type HubFilters, type ReadingModule,
} from './logic';

/** The Reading hub: the suggested passage, the learner's numbers, filters and every passage of the chosen paper. */
export function ReadingHub() {
  const profileModule = useProfile((s) => s.profile.module);
  const attempts = useProgress((s) => s.attempts);
  const best = useProgress((s) => s.best);
  const inProgress = useProgress((s) => s.inProgress);
  const progress = useMemo(() => ({ best, inProgress }), [best, inProgress]);
  const [params, setParams] = useSearchParams();

  const all = manifest.reading;
  const knownTypes = useMemo(() => [...new Set(all.flatMap((e) => e.types))], [all]);
  const filters = parseFilters(params, profileModule, knownTypes);
  const { module } = filters;

  const update = useCallback(
    (next: HubFilters) => setParams(filtersToParams(next, profileModule), { replace: true, preventScrollReset: true }),
    [profileModule, setParams],
  );
  const patch = (change: Partial<HubFilters>) => update({ ...filters, ...change });
  // A new paper has different tests and types, so switching starts from a clean slate.
  const switchModule = (next: ReadingModule) => update(clearFilters({ ...filters, module: next }));

  const mine = useMemo(() => setsForModule(all, module), [all, module]);
  const choices = useMemo(() => filterChoices(all, module), [all, module]);
  const stats = useMemo(() => hubStats(all, module, attempts, progress), [all, module, attempts, progress]);
  const suggestion = useMemo(() => nextUp(all, module, progress), [all, module, progress]);
  const results = filterSets(all, filters, progress);
  const groups = groupByTest(results);
  // Group under test headings only while most tests still show two or more passages.
  const grouped = groups.length > 0 && results.length / groups.length >= 1.5;
  const active = activeFilterCount(filters);
  const article = filters.type ? guideArticleFor(filters.type, manifest.articles) : undefined;
  const otherModule: ReadingModule = module === 'academic' ? 'general' : 'academic';

  const card = (entry: ReadingEntry, showTest: boolean) => {
    const key = progressKey(entry.id);
    return (
      <SetCard
        key={entry.id}
        entry={entry}
        status={setStatus(entry.id, progress)}
        bestPct={best[key]?.pct ?? null}
        answered={Object.keys(inProgress[key]?.answers ?? {}).length}
        showTest={showTest}
        highlightType={filters.type}
      />
    );
  };

  return (
    <Page skill="reading" title="Reading">
      <PageHeader
        eyebrow="Practise"
        eyebrowIcon={BookOpen}
        title="Reading"
        subtitle="Exam-style passages with every question type, and an explanation for every answer."
        actions={
          all.length ? (
            <Segmented<ReadingModule>
              label="Which test?"
              value={module}
              onChange={switchModule}
              options={[
                { value: 'academic', label: 'Academic', icon: GraduationCap },
                { value: 'general', label: 'General Training', icon: Briefcase },
              ]}
            />
          ) : null
        }
      />

      {all.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={180} />}
          title="Passages are on their way"
          body="Nimbus is still writing the reading passages. Everything else is ready to use."
          action={<Button to="/" icon={Home}>Back to home</Button>}
        />
      ) : mine.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={180} />}
          title={`No ${moduleLabel(module)} passages yet`}
          body="They are being written now. Try the other paper in the meantime: the skills are the same."
          action={<Button onClick={() => switchModule(otherModule)}>Show {moduleLabel(otherModule)}</Button>}
        />
      ) : (
        <>
          <HubIntro module={module} stats={stats} next={suggestion} />

          <section aria-label="Find a passage" className="mt-8 space-y-4 sm:mt-10">
            <TypeChips types={choices.types} value={filters.type} onChange={(type) => patch({ type })} article={article} />
            <HubFiltersBar filters={filters} choices={choices} onChange={patch} onClear={() => update(clearFilters(filters))} active={active} results={results.length} />
          </section>

          <div className="mt-6">
            {results.length === 0 ? (
              <EmptyState
                art={<EmptyArt kind="no-results" size={170} />}
                title="No passages match"
                body="Try fewer filters, or another question type."
                action={<Button variant="outline" onClick={() => update(clearFilters(filters))}>Clear filters</Button>}
              />
            ) : grouped ? (
              <div className="space-y-8">
                {groups.map((group) => {
                  const doneHere = group.sets.filter((e) => best[progressKey(e.id)]).length;
                  return (
                    <section key={group.test} aria-labelledby={`reading-test-${group.test}`}>
                      <div className="mb-3 flex items-baseline justify-between gap-3">
                        <h2 id={`reading-test-${group.test}`} className="font-display text-lg font-extrabold tracking-tight text-ink">
                          Test {group.test}
                        </h2>
                        <p className="text-sm font-medium text-muted tabular">
                          {doneHere} of {group.sets.length} done
                        </p>
                      </div>
                      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{group.sets.map((e) => card(e, false))}</ul>
                    </section>
                  );
                })}
              </div>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{results.map((e) => card(e, true))}</ul>
            )}
          </div>
        </>
      )}
    </Page>
  );
}
