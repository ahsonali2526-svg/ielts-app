/**
 * `/speaking/simulator`: a full mock speaking test. Setup (choices and a mic check), the run (the examiner reads
 * every line aloud through text-to-speech, Part 1 to Part 3, timed like the test), then results with playback,
 * a SpeechReport per part and SelfAssess, saved once with the band. Works with no microphone and no voice.
 */
import { useState } from 'react';
import { MessagesSquare } from 'lucide-react';
import { loadCueCard, loadPart1, manifest, type CueCard, type SpeakingPart1 } from '@/content';
import { primeTts } from '@/lib/speech';
import { play } from '@/lib/sound';
import { Button, EmptyState, ErrorState, Page, PageHeader } from '@/ui';
import { EmptyArt, Mascot } from '@/graphics/art';
import { useExaminer } from '../hooks/useExaminer';
import { PREF_CAPTIONS, useBoolPref } from '../hooks/usePref';
import { useRecordOnce } from '../hooks/useRecordOnce';
import { useTakes } from '../hooks/useTakes';
import { buildInterview, planInterview, type InterviewStep } from '../logic/interview';
import { summarise, type AnswerRecord } from '../logic/session';
import { SimResults } from './SimResults';
import { SimRun } from './SimRun';
import { SimSetup, type SimOptions } from './SimSetup';

type Stage = { kind: 'setup' } | { kind: 'run'; steps: InterviewStep[]; card: CueCard | null } | { kind: 'results'; records: AnswerRecord[]; early: boolean };

export function SimulatorScreen() {
  const [round, setRound] = useState(0);
  return <Simulator key={round} onAgain={() => setRound((n) => n + 1)} />;
}

function Simulator({ onAgain }: { onAgain: () => void }) {
  const examiner = useExaminer();
  const takes = useTakes();
  const { record, saved } = useRecordOnce();
  const [captions, setCaptions] = useBoolPref(PREF_CAPTIONS, true);
  const [options, setOptions] = useState<Omit<SimOptions, 'captions'>>({ mode: 'record', first: 'any', cueId: '' });
  const [stage, setStage] = useState<Stage>({ kind: 'setup' });
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);

  const start = async () => {
    // Unlock speech from this tap (iOS), before any await.
    try {
      primeTts();
    } catch {
      /* no speech: the questions are shown as text */
    }
    play('tap');
    const plan = planInterview(manifest, { seed: Date.now(), first: options.first, cueId: options.cueId || null });
    if (!plan) return;
    setStarting(true);
    setFailure(null);
    try {
      const topics = (await Promise.all(plan.part1.map((id) => loadPart1(id).catch(() => null)))).filter((t): t is SpeakingPart1 => t !== null);
      const card = plan.cueId ? await loadCueCard(plan.cueId).catch(() => null) : null;
      if (topics.length === 0) throw new Error('No Part 1 topics could be loaded.');
      setStage({ kind: 'run', steps: buildInterview(plan, topics, card, new Date().getHours()), card });
      window.scrollTo?.({ top: 0 });
    } catch (e) {
      setFailure(e);
    } finally {
      setStarting(false);
    }
  };

  const title = stage.kind === 'results' ? 'Your mock speaking test' : 'Speaking test simulator';
  return (
    <Page skill="speaking" title={title}>
      <PageHeader
        back={stage.kind === 'run' ? undefined : '/speaking'}
        backLabel="Speaking"
        eyebrow="Mock speaking test"
        eyebrowIcon={MessagesSquare}
        title={title}
        subtitle={
          stage.kind === 'setup'
            ? 'A full interview with Nimbus as your examiner: three parts, about 12 minutes, every question read aloud.'
            : stage.kind === 'run'
              ? 'Answer out loud, in full sentences. Keep going: there is no pause in the real test.'
              : undefined
        }
        art={stage.kind === 'setup' ? <Mascot mood="wave" size={140} className="h-auto w-full" /> : undefined}
      />

      {manifest.part1.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-content" size={150} />}
          title="The simulator needs questions"
          body="Part 1 topics are on their way. The pronunciation lab is ready now."
          action={<Button to="/speaking/pronunciation">Open the lab</Button>}
        />
      ) : stage.kind === 'setup' ? (
        <>
          {failure ? <ErrorState className="mb-5" compact error={failure} message="The test could not be prepared." onRetry={() => void start()} /> : null}
          <SimSetup
            options={{ ...options, captions }}
            onChange={({ captions: c, ...rest }) => {
              if (c !== undefined) setCaptions(c);
              setOptions((o) => ({ ...o, ...rest }));
            }}
            onStart={() => void start()}
            starting={starting}
            examiner={examiner}
          />
        </>
      ) : stage.kind === 'run' ? (
        <SimRun
          steps={stage.steps}
          card={stage.card}
          examiner={examiner}
          mode={options.mode}
          captions={captions}
          takes={takes}
          onComplete={(records, early) => {
            examiner.stop();
            play('complete');
            setStage({ kind: 'results', records, early });
            window.scrollTo?.({ top: 0 });
          }}
        />
      ) : (
        <SimResults
          records={stage.records}
          takes={takes}
          early={stage.early}
          saved={saved !== null}
          savedBand={saved?.band ?? null}
          onAgain={onAgain}
          onSave={(r) => {
            const s = summarise(stage.records);
            record({
              refId: 'simulator',
              title: 'Speaking test simulator',
              mode: 'simulator',
              band: r?.band,
              correct: s.answers,
              total: stage.records.filter((x) => !x.warmUp).length,
              detail: { early: stage.early, answered: s.answers, speakingSeconds: s.seconds, onTarget: s.onTarget, parts: [...new Set(stage.records.map((x) => x.part))], criteria: r?.criteria },
            });
          }}
        />
      )}
    </Page>
  );
}
