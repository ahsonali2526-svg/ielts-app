/**
 * The placement test (opened from the level step of the welcome flow, and again from Settings): an intro, then five
 * short parts (grammar and vocabulary, Reading, Listening, Writing, Speaking), each one skippable, then the result.
 * The result goes back to the flow, which keeps it in the profile; nothing here is recorded as a practice attempt.
 */
import { useMemo, useState } from 'react';
import { ArrowRight, Clock, SkipForward } from 'lucide-react';
import { loadDeck, loadGrammar, manifest, useContent } from '@/content';
import { EmptyArt } from '@/graphics/art';
import { ExerciseRunner } from '@/engine/exercises';
import { useBackHandler } from '@/lib/backStack';
import { dayKey } from '@/lib/dates';
import type { Module } from '@/store/profile';
import { Badge, Button, Card, EmptyState, ErrorState, Page, PageHeader, SKILL_META, Skeleton, useConfirm } from '@/ui';
import { CHECK_MIN, buildCheck, pickDeck, pickLessons, resultMap, scoreCheck, type CheckScore } from './levelCheck';
import { emptyOutcome, isEmptyOutcome, nextPart, PART_META, PLACEMENT_PARTS, TOTAL_MINUTES, type PlacementOutcome, type PlacementPart } from './placement';
import { PART_SKILL, PartFrame, PartIntro } from './placement/PartFrame';
import { PlacementResult } from './placement/PlacementResult';
import { ListeningPart, ReadingPart } from './placement/QuestionParts';
import { RatingPart } from './placement/RatingPart';

export interface LevelCheckProps {
  /** The learner's test type, so the Reading part uses a text of the right kind. */
  module?: Module | null;
  /** The test finished with at least one part measured. */
  onResult: (outcome: PlacementOutcome) => void;
  onClose: () => void;
}

async function loadCheck(seed: string) {
  // One lesson failing to load should not sink the whole check: use the ones that arrived (the part offers a skip
  // when too few questions remain).
  const settled = await Promise.allSettled(pickLessons(manifest.grammar ?? [], seed).map((e) => loadGrammar(e.id)));
  const lessons = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  const deckEntry = pickDeck(manifest.vocabDecks ?? []);
  const deck = deckEntry ? await loadDeck(deckEntry.id).catch(() => null) : null;
  // Nothing arrived at all although content exists: that is a load failure (offline, stale chunk), not an empty bank.
  const failed = settled.find((r) => r.status === 'rejected');
  if (lessons.length === 0 && !deck && failed) throw failed.reason;
  return buildCheck(lessons, deck, seed);
}

interface LanguagePartProps {
  seed: string;
  onDone: (score: CheckScore) => void;
  onSkip: () => void;
  onLeave: () => void;
}

/** Part 1: the ten grammar and vocabulary questions, run with the shared ExerciseRunner (no review round, no XP). */
function LanguagePart({ seed, onDone, onSkip, onLeave }: LanguagePartProps) {
  const { data, loading, error } = useContent(() => loadCheck(seed), [seed]);
  const skip = (
    <Button icon={SkipForward} onClick={onSkip}>
      Skip this part
    </Button>
  );
  if (loading) {
    return (
      <PartFrame part="language" onLeave={onLeave} subtitle="Getting 10 questions ready">
        <Card padding="lg" className="space-y-4" aria-busy="true">
          <Skeleton variant="text" lines={2} />
          <Skeleton height={56} />
          <Skeleton height={56} />
          <Skeleton height={56} />
        </Card>
      </PartFrame>
    );
  }
  if (error || !data) {
    return (
      <PartFrame part="language" onLeave={onLeave}>
        <ErrorState error={error} message="The questions did not load. You can skip this part for now." action={skip} />
      </PartFrame>
    );
  }
  if (data.length < CHECK_MIN) {
    return (
      <PartFrame part="language" onLeave={onLeave}>
        <EmptyState art={<EmptyArt kind="no-content" size={180} />} title="This part is not ready yet" body="Questions are still being added. Skip it for now." action={skip} />
      </PartFrame>
    );
  }
  return (
    <ExerciseRunner
      exercises={data.map((i) => i.exercise)}
      title="Placement test"
      skill="grammar"
      review={false}
      xpKind="grammar"
      xpMode="placement"
      // The score moves the test straight on, so the runner's summary (and its XP preview) never shows.
      onFinish={(r) => onDone(scoreCheck(data, resultMap(r)))}
      onExit={onSkip}
    />
  );
}

function Intro({ onStart, onClose }: { onStart: () => void; onClose: () => void }) {
  return (
    <Page skill="brand" width="narrow" title="Placement test">
      <PageHeader back={onClose} backLabel="Not now" eyebrow="Placement test" title="Find your starting level" subtitle={`About ${TOTAL_MINUTES} minutes across all four skills. Skip any part you like.`} />
      <Card padding="md" className="animate-rise">
        <ol className="divide-y divide-line/70">
          {PLACEMENT_PARTS.map((part, i) => {
            const Icon = SKILL_META[PART_SKILL[part]].icon;
            return (
              <li key={part} className="flex items-center gap-3 py-3">
                <span className={`skill-${PART_SKILL[part]} grid size-10 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill-ink`}>
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">
                    {i + 1}. {PART_META[part].title}
                  </span>
                  <span className="block text-sm text-muted">{PART_META[part].blurb}</span>
                </span>
                <Badge icon={Clock}>{PART_META[part].minutes} min</Badge>
              </li>
            );
          })}
        </ol>
      </Card>
      <p className="mt-4 text-sm text-muted">Every band you get is an estimate. Skipped skills stay unmeasured until you practise them.</p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onClose}>
          Not now
        </Button>
        <Button size="lg" iconRight={ArrowRight} onClick={onStart}>
          Start the test
        </Button>
      </div>
    </Page>
  );
}

type Stage = { kind: 'intro' } | { kind: 'part'; part: PlacementPart; started: boolean } | { kind: 'result' };

export function LevelCheck({ module, onResult, onClose }: LevelCheckProps) {
  // A new mix each time the test opens (a retake should not repeat the same questions).
  const [round, setRound] = useState(0);
  const seed = useMemo(() => `${dayKey()}|${round}|${Math.floor(Math.random() * 1e6)}`, [round]);
  const [stage, setStage] = useState<Stage>({ kind: 'intro' });
  const [outcome, setOutcome] = useState<PlacementOutcome>(emptyOutcome);
  const confirm = useConfirm();

  const top = () => {
    try {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      /* staying in place is fine */
    }
  };
  const finish = (result: PlacementOutcome) => {
    if (isEmptyOutcome(result)) {
      onClose();
      return;
    }
    onResult(result);
    setStage({ kind: 'result' });
    top();
  };
  const advance = (from: PlacementPart, result: PlacementOutcome) => {
    setOutcome(result);
    const next = nextPart(from);
    if (next) {
      setStage({ kind: 'part', part: next, started: false });
      top();
    } else finish(result);
  };
  const leave = async () => {
    const some = !isEmptyOutcome(outcome);
    const ok = await confirm({
      title: 'Leave the placement test?',
      message: some ? 'The parts you have finished will be kept. The rest stay unmeasured.' : 'Nothing has been measured yet. You can take the test later.',
      confirmLabel: 'Leave',
      cancelLabel: 'Keep going',
    });
    if (ok) finish(outcome);
  };
  const onLeave = () => void leave();
  // The phone's Back button: the intro and the result close the test, a part asks first, as its Leave button does.
  useBackHandler(() => {
    if (stage.kind === 'intro' || stage.kind === 'result') onClose();
    else onLeave();
  });

  if (stage.kind === 'intro') {
    return (
      <Intro
        onClose={onClose}
        onStart={() => {
          setStage({ kind: 'part', part: PLACEMENT_PARTS[0], started: false });
          top();
        }}
      />
    );
  }
  if (stage.kind === 'result') {
    return (
      <PlacementResult
        outcome={outcome}
        onDone={onClose}
        onRetake={() => {
          setOutcome(emptyOutcome());
          setRound((r) => r + 1);
          setStage({ kind: 'intro' });
          top();
        }}
      />
    );
  }

  const { part } = stage;
  const skip = () => advance(part, outcome);
  if (!stage.started) {
    return (
      <PartIntro
        part={part}
        onLeave={onLeave}
        onSkip={skip}
        onStart={() => {
          setStage({ kind: 'part', part, started: true });
          top();
        }}
      />
    );
  }
  const withBand = (band: number | null) => ({ ...outcome, bands: { ...outcome.bands, [part]: band } });
  switch (part) {
    case 'language':
      return <LanguagePart key={seed} seed={seed} onLeave={onLeave} onSkip={skip} onDone={(score) => advance(part, { ...outcome, language: score })} />;
    case 'reading':
    case 'listening':
      return (
        <Body
          part={part}
          module={module}
          seed={seed}
          onLeave={onLeave}
          onSkip={skip}
          onDone={(score) => advance(part, score ? { ...withBand(score.band), scores: { ...outcome.scores, [part]: score } } : outcome)}
        />
      );
    case 'writing':
    case 'speaking':
      return <RatingPart key={`${part}-${seed}`} skill={part} seed={seed} onLeave={onLeave} onDone={(band) => advance(part, withBand(band))} />;
  }
}

function Body({ part, ...props }: { part: 'reading' | 'listening' } & Parameters<typeof ReadingPart>[0]) {
  return part === 'reading' ? <ReadingPart key={`reading-${props.seed}`} {...props} /> : <ListeningPart key={`listening-${props.seed}`} {...props} />;
}
