/**
 * One listening set from start to finish: the ready card, the test (player + questions) and the review. Exam mode
 * hides the app's navigation while the recording runs, like the real test; practice keeps it.
 */
import { useMemo } from 'react';
import type { ListeningSet } from '@/content';
import { useChrome } from '@/shell';
import { Page, PageHeader } from '@/ui';
import { PART_META } from '../logic/catalogue';
import type { PartScore, SetMode } from '../logic/run';
import { ReadyCard } from './ReadyCard';
import { ReviewStage } from './ReviewStage';
import { TestStage } from './TestStage';
import { useSetSession } from './useSetSession';
import { useVoiceStatus } from './useVoiceStatus';

export interface SetSessionViewProps {
  set: ListeningSet;
  presetMode: SetMode | null;
  /** Scores of earlier parts when this set is part of a full-test run. */
  run: PartScore[] | null;
}

export function SetSessionView({ set, presetMode, run }: SetSessionViewProps) {
  const voice = useVoiceStatus();
  const session = useSetSession(set, presetMode, voice);
  const { phase, mode } = session;
  const running = phase === 'reading' || phase === 'test';
  useChrome({ hidden: running && mode === 'exam' });

  const eyebrow = useMemo(() => {
    const part = `Part ${set.part} · ${PART_META[set.part].short}`;
    return run ? `Full test ${set.test} · ${part}` : `Test ${set.test} · ${part}`;
  }, [set.part, set.test, run]);

  const title = phase === 'review' ? `${set.title}: review` : set.title;

  return (
    <Page skill="listening" title={title}>
      <PageHeader
        back="/listening"
        backLabel={running ? 'Leave (answers are saved)' : 'All recordings'}
        eyebrow={eyebrow}
        title={set.title}
        subtitle={phase === 'ready' ? set.blurb : undefined}
        className={running ? 'mb-4 sm:mb-6' : undefined}
      />
      {phase === 'ready' ? (
        <ReadyCard set={set} session={session} voice={voice} run={run} />
      ) : phase === 'review' && session.review ? (
        <ReviewStage set={set} review={session.review} voice={voice} run={run} onRetry={session.retry} />
      ) : (
        <TestStage set={set} session={session} voice={voice} />
      )}
    </Page>
  );
}
