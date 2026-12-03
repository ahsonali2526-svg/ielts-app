/**
 * /listening: every recording in the bank, grouped by test. Intro strip with the learner's numbers and the one next
 * step, filters kept in the URL, full-test rows, and kind empty states for an empty bank or an empty filter.
 */
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { Headphones } from 'lucide-react';
import { manifest } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { estimateBands, useProfile, useProgress } from '@/store';
import { Button, EmptyState, Page, PageHeader } from '@/ui';
import {
  activeFilterCount, applyFilters, filtersToParams, groupByTest, listeningKey, listeningNumbers, NO_FILTERS, parseFilters,
  suggestNext, testNumbers, typeCounts, type HubFilters as Filters,
} from '../logic/catalogue';
import { HubFilters } from './HubFilters';
import { IntroStrip } from './IntroStrip';
import { TestSection } from './TestSection';

export function ListeningHub() {
  const entries = manifest.listening;
  const [params, setParams] = useSearchParams();
  const best = useProgress((s) => s.best);
  const inProgress = useProgress((s) => s.inProgress);
  const attempts = useProgress((s) => s.attempts);
  const studyModule = useProfile((s) => s.profile.module);

  const types = useMemo(() => typeCounts(entries), [entries]);
  const tests = useMemo(() => testNumbers(entries), [entries]);
  const wholeTests = useMemo(() => groupByTest(entries), [entries]);
  const filters = useMemo(() => parseFilters(params, types.map((t) => t.type)), [params, types]);
  const isDone = useCallback((id: string) => best[listeningKey(id)] !== undefined, [best]);
  const shown = useMemo(() => applyFilters(entries, filters, isDone), [entries, filters, isDone]);
  const groups = useMemo(() => groupByTest(shown), [shown]);
  const numbers = useMemo(() => listeningNumbers(attempts, best, entries), [attempts, best, entries]);
  const band = useMemo(() => estimateBands(attempts, studyModule).listening, [attempts, studyModule]);
  const suggestion = useMemo(() => suggestNext(entries, best, inProgress), [entries, best, inProgress]);
  const next = suggestion ? entries.find((e) => e.id === suggestion.id) : undefined;

  const setFilters = (f: Filters) => setParams(filtersToParams(f), { replace: true, preventScrollReset: true });
  // The full-test row makes sense only when the learner is looking at whole tests.
  const showFullTest = filters.part === null && filters.type === null && filters.status === 'all';
  const minutes = Math.round(entries.reduce((s, e) => s + e.seconds, 0) / 60);

  return (
    <Page skill="listening" title="Listening">
      <PageHeader
        eyebrow="Listening"
        eyebrowIcon={Headphones}
        title="Listening practice"
        subtitle={
          entries.length
            ? `${entries.length} recordings in ${tests.length} ${tests.length === 1 ? 'test' : 'tests'}, about ${minutes} minutes of listening. Pick one and answer as you listen.`
            : 'Recordings with exam-style questions, read aloud in different English accents.'
        }
      />

      {entries.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={180} />}
          title="Recordings are on their way"
          body="Nimbus is still recording the first listening tests. Try vocabulary or reading while you wait."
          action={<Button variant="primary" to="/vocabulary">Practise vocabulary</Button>}
        />
      ) : (
        <>
          <IntroStrip numbers={numbers} band={band} suggestion={suggestion} next={next} />
          <HubFilters filters={filters} onChange={setFilters} tests={tests} types={types} shown={shown.length} total={entries.length} />
          {groups.length === 0 ? (
            <EmptyState
              art={<EmptyArt kind={filters.status === 'new' ? 'all-done' : 'no-results'} size={170} />}
              title={filters.status === 'new' ? 'You have done all of these' : 'No recordings match'}
              body={filters.status === 'new' ? 'Every recording that fits these filters is finished. Well done! Try another part or test.' : 'Try fewer filters to see more recordings.'}
              action={
                activeFilterCount(filters) > 0 ? (
                  <Button variant="outline" onClick={() => setFilters(NO_FILTERS)}>
                    Show all recordings
                  </Button>
                ) : undefined
              }
            />
          ) : (
            groups.map((g) => (
              <TestSection
                key={g.test}
                test={g.test}
                entries={g.entries}
                whole={wholeTests.find((w) => w.test === g.test)}
                showFullTest={showFullTest}
                best={best}
                inProgress={inProgress}
              />
            ))
          )}
        </>
      )}
    </Page>
  );
}
