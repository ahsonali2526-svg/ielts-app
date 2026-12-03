/**
 * The optional level check: loads one grammar lesson per level and the widest-spread vocabulary deck, builds 10
 * mixed questions and runs them with the shared ExerciseRunner. The rough band goes back to the flow.
 */
import { useMemo } from 'react';
import { loadDeck, loadGrammar, manifest, useContent } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { ExerciseRunner } from '@/engine/exercises';
import { dayKey } from '@/lib/dates';
import { useProgress } from '@/store';
import { Button, Card, EmptyState, ErrorState, Page, PageHeader, Skeleton } from '@/ui';
import { CHECK_MIN, buildCheck, pickDeck, pickLessons, resultMap, scoreCheck, type CheckScore } from './levelCheck';

export interface LevelCheckProps {
  onResult: (score: CheckScore) => void;
  onClose: () => void;
}

async function loadCheck(seed: string) {
  // One lesson failing to load should not sink the whole check: use the ones that arrived (the screen falls back
  // to "pick my level" when too few questions remain).
  const settled = await Promise.allSettled(pickLessons(manifest.grammar ?? [], seed).map((e) => loadGrammar(e.id)));
  const lessons = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const deckEntry = pickDeck(manifest.vocabDecks ?? []);
  const deck = deckEntry ? await loadDeck(deckEntry.id).catch(() => null) : null;
  // Nothing arrived at all although content exists: that is a load failure (offline, stale chunk), not an empty bank.
  const failed = settled.find((r) => r.status === 'rejected');
  if (lessons.length === 0 && !deck && failed) throw failed.reason;
  return buildCheck(lessons, deck, seed);
}

export function LevelCheck({ onResult, onClose }: LevelCheckProps) {
  // A new mix each time the check opens (a retake should not repeat the same questions).
  const seed = useMemo(() => `${dayKey()}|${Math.floor(Math.random() * 1e6)}`, []);
  const { data, loading, error } = useContent(() => loadCheck(seed), [seed]);

  if (loading) {
    return (
      <Page skill="brand" width="narrow" title="Level check">
        <PageHeader back={onClose} title="Level check" subtitle="Getting 10 questions ready" />
        <Card padding="lg" className="space-y-4" aria-busy="true">
          <Skeleton variant="text" lines={2} />
          <Skeleton height={56} />
          <Skeleton height={56} />
          <Skeleton height={56} />
        </Card>
      </Page>
    );
  }
  if (error || !data) {
    return (
      <Page skill="brand" width="narrow" title="Level check">
        <PageHeader back={onClose} title="Level check" />
        <ErrorState error={error} message="The questions did not load. You can pick your level yourself instead." action={<Button onClick={onClose}>Pick my level</Button>} />
      </Page>
    );
  }
  if (data.length < CHECK_MIN) {
    return (
      <Page skill="brand" width="narrow" title="Level check">
        <PageHeader back={onClose} title="Level check" />
        <EmptyState
          art={<EmptyArt kind="no-content" size={180} />}
          title="The level check is not ready yet"
          body="Questions are still being added. Pick a rough level for now and change it any time."
          action={<Button onClick={onClose}>Pick my level</Button>}
        />
      </Page>
    );
  }
  return (
    <ExerciseRunner
      exercises={data.map((i) => i.exercise)}
      title="Level check"
      skill="brand"
      review={false}
      xpKind="grammar"
      xpMode="placement"
      onFinish={(r) => {
        const score = scoreCheck(data, resultMap(r));
        onResult(score);
        try {
          useProgress.getState().recordAttempt({
            kind: 'grammar',
            refId: 'level-check',
            title: 'Level check',
            seconds: r.seconds,
            correct: r.correct,
            total: r.total,
            band: score.band,
            mode: 'placement',
          });
        } catch {
          /* recording is a bonus here; the result still reaches the flow */
        }
      }}
      onExit={onClose}
      onDone={onClose}
    />
  );
}
