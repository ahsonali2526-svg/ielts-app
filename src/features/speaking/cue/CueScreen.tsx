/**
 * `/speaking/cue/:id`: a Part 2 card as a real task card, then the test's rhythm: one minute to prepare (notes, with
 * example notes to reveal), up to two minutes to talk, playback with the sample talk and vocabulary, the follow-up
 * question, then the linked Part 3 discussion, and a wrap-up with SelfAssess that saves the attempt.
 */
import { useState } from 'react';
import { useParams } from 'react-router';
import { ArrowRight, Eye, NotebookPen, Timer, Volume2 } from 'lucide-react';
import { loadCueCard, manifest, useContent, type CueCard } from '@/content';
import { PrepTimer, SpeakButton } from '@/engine/audio';
import { pick } from '@/lib/random';
import { play } from '@/lib/sound';
import { useProgress } from '@/store';
import { Button, Card, Page, PageHeader, Stepper, useReducedMotion } from '@/ui';
import { CueCardSheet } from '../components/CueCardSheet';
import { DetailSkeleton, LoadFailed, NotFound, VoiceSwitch } from '../components/ScreenStates';
import { Tip, VocabList } from '../components/StudyBits';
import { WrapUp } from '../components/WrapUp';
import { useExaminer } from '../hooks/useExaminer';
import { useRecordOnce } from '../hooks/useRecordOnce';
import { useTakes } from '../hooks/useTakes';
import { categoryMeta } from '../logic/topics';
import { Part3Stage } from './Part3Stage';
import { ReviewStage } from './ReviewStage';
import { TalkStage } from './TalkStage';

export function CueScreen() {
  const { id = '' } = useParams();
  const entry = manifest.cueCards.find((e) => e.id === id);
  const [attempt, setAttempt] = useState(0);
  const [round, setRound] = useState(0);
  const { data, loading, error } = useContent(() => (entry ? loadCueCard(entry.id) : Promise.reject(new Error('missing'))), [entry?.id, attempt]);
  return (
    <Page skill="speaking" title={entry ? 'Part 2 cue card' : 'Card not found'}>
      {!entry ? <NotFound what="cue card" /> : loading ? <DetailSkeleton /> : error || !data ? <LoadFailed title={entry.title} error={error} onRetry={() => setAttempt((n) => n + 1)} /> : <CuePractice key={`${data.id}-${round}`} card={data} onRestart={() => setRound((n) => n + 1)} />}
    </Page>
  );
}

const STAGES = ['card', 'prep', 'talk', 'review', 'part3', 'done'] as const;
type Stage = (typeof STAGES)[number];
const STEP_LABELS = ['Card', 'Prepare', 'Talk', 'Review', 'Part 3', 'Finish'];

function CuePractice({ card, onRestart }: { card: CueCard; onRestart: () => void }) {
  const examiner = useExaminer();
  const reduced = useReducedMotion();
  const takes = useTakes();
  const { record, saved } = useRecordOnce();
  const [stage, setStageState] = useState<Stage>('card');
  const [notes, setNotes] = useState('');
  const [talks, setTalks] = useState(0);
  const meta = categoryMeta(card.category);
  const [next] = useState(() => pick(manifest.cueCards.filter((c) => c.id !== card.id && c.category === card.category), Date.now()) ?? pick(manifest.cueCards.filter((c) => c.id !== card.id), Date.now()));

  const setStage = (s: Stage) => {
    examiner.stop();
    setStageState(s);
    if (s === 'review') useProgress.getState().markDone(`speaking/${card.id}/sample`);
    window.scrollTo?.({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  const items = [
    { key: 'talk', question: card.title, part: 2 as const, take: takes.takes.talk, label: 'Long turn' },
    ...card.part3.map((q, i) => ({ key: `p3-${i}`, question: q.q, part: 3 as const, take: takes.takes[`p3-${i}`], label: 'Part 3' })),
  ];
  const current = STAGES.indexOf(stage);

  return (
    <>
      <PageHeader
        back="/speaking"
        backLabel="Speaking"
        eyebrow={`Part 2 · ${meta.label}`}
        eyebrowIcon={meta.icon}
        title={card.title}
        subtitle={stage === 'done' ? 'All done. Here is how your talk and discussion went.' : 'One minute to prepare, one to two minutes to talk, then a discussion.'}
        actions={stage === 'done' ? undefined : <VoiceSwitch examiner={examiner} />}
      />
      <Stepper steps={STEP_LABELS} current={current} onSelect={(i) => { const s = STAGES[i]; if (s && i < current && stage !== 'done') setStage(s); }} className="mb-6" />

      {stage === 'card' ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
          <div className="flex flex-col gap-4">
            <CueCardSheet title={card.title} bullets={card.bullets} category={card.category} />
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Button variant="primary" size="lg" icon={Timer} onClick={() => setStage('prep')}>
                Start my minute to prepare
              </Button>
              {examiner.supported ? (
                <Button variant="soft" icon={Volume2} onClick={() => void examiner.sayNow(`${card.title.replace(/[\s.!?]*$/, '.')} You should say: ${card.bullets.join(', ')}.`)}>
                  Hear the task
                </Button>
              ) : null}
              <Button variant="ghost" iconRight={ArrowRight} onClick={() => setStage('talk')}>
                Skip to talking
              </Button>
            </div>
          </div>
          <aside className="flex flex-col gap-4">
            <Tip title="A shape that always works">
              Start with one sentence that names your choice. Then go through the bullet points in order, add a small story or example, and finish with the
              last point: how you feel and why. That last point is where high bands are won.
            </Tip>
            <VocabList terms={card.vocabulary} title="Words you could use" />
          </aside>
        </div>
      ) : null}

      {stage === 'prep' ? (
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <CueCardSheet compact title={card.title} bullets={card.bullets} category={card.category} />
          <PrepTimer
            seconds={60}
            defaultNotes={notes}
            onNotesChange={setNotes}
            onDone={(n) => {
              setNotes(n);
              play('tap');
              setStage('talk');
            }}
          >
            <ExampleNotes notes={card.notes} />
          </PrepTimer>
        </div>
      ) : null}

      {stage === 'talk' ? (
        <TalkStage
          key={talks}
          card={card}
          notes={notes}
          onDone={(r) => {
            takes.keep('talk', r);
            play('complete');
            setStage('review');
          }}
        />
      ) : null}

      {stage === 'review' ? (
        <div className="mx-auto max-w-3xl">
          <ReviewStage
            card={card}
            take={takes.takes.talk}
            onRetry={() => {
              setTalks((n) => n + 1);
              setStage('talk');
            }}
            onNext={() => setStage(card.part3.length > 0 ? 'part3' : 'done')}
          />
        </div>
      ) : null}

      {stage === 'part3' ? <Part3Stage card={card} examiner={examiner} takes={takes} onFinish={() => { play('complete'); setStage('done'); }} /> : null}

      {stage === 'done' ? (
        <div className="mx-auto max-w-3xl">
          <WrapUp
            items={items}
            target={3}
            title="Your talk and discussion"
            onBack={() => setStage('talk')}
            saved={saved !== null}
            savedBand={saved?.band ?? null}
            onSave={(r, s) => record({ refId: card.id, title: `Part 2: ${card.title}`, mode: 'cue-card', band: r?.band, correct: s.answers, total: items.length, detail: { answered: s.answers, speakingSeconds: s.seconds, longTurnSeconds: takes.takes.talk?.seconds ?? 0, criteria: r?.criteria } })}
            next={
              <>
                {next ? (
                  <Button to={`/speaking/cue/${next.id}`} variant="primary" iconRight={ArrowRight}>
                    Try another card
                  </Button>
                ) : null}
                <Button variant="soft" onClick={onRestart}>
                  Practise this card again
                </Button>
                <Button to="/speaking" variant="ghost">
                  Back to Speaking
                </Button>
              </>
            }
          />
        </div>
      ) : null}
    </>
  );
}

function ExampleNotes({ notes }: { notes: readonly string[] }) {
  const [open, setOpen] = useState(false);
  if (notes.length === 0) return null;
  return (
    <Card tone="soft" padding="sm" className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-display text-sm font-extrabold text-ink">
          <NotebookPen aria-hidden="true" className="size-4 text-skill" /> Example notes
          {open ? <SpeakButton text={notes.join(', ')} size="sm" variant="ghost" label="Listen to the notes" /> : null}
        </p>
        <Button size="sm" variant="ghost" icon={Eye} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'Hide' : 'Show me'}
        </Button>
      </div>
      {open ? (
        <ul className="mt-2 flex flex-wrap gap-1.5 animate-rise">
          {notes.map((n, i) => (
            <li key={`${i}-${n}`} className="rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium text-ink">
              {n}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted">Stuck? Peek at how a strong candidate would note this card: keywords only.</p>
      )}
    </Card>
  );
}
