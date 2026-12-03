/**
 * `/speaking/part1/:id`: one Part 1 topic, one question at a time. The examiner asks it aloud (or it is shown as
 * text), the learner records a 20 to 30 second answer, plays it back and compares it with the sample answer, tip and
 * vocabulary. The end shows every answer, a SpeechReport when there is a transcript, SelfAssess, and saves.
 */
import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Flag, RotateCcw } from 'lucide-react';
import { loadPart1, manifest, useContent, type SpeakingPart1 } from '@/content';
import { play } from '@/lib/sound';
import { Badge, Button, Card, Page, PageHeader, ProgressBar, cx, useReducedMotion } from '@/ui';
import { QuestionPractice } from '../components/QuestionPractice';
import { DetailSkeleton, LoadFailed, NotFound, NothingYet, VoiceSwitch } from '../components/ScreenStates';
import { VocabList } from '../components/StudyBits';
import { TopicTile } from '../components/TopicTile';
import { WrapUp, type WrapUpItem } from '../components/WrapUp';
import { useAutoSay } from '../hooks/useAutoSay';
import { useExaminer } from '../hooks/useExaminer';
import { useRecordOnce } from '../hooks/useRecordOnce';
import { useTakes } from '../hooks/useTakes';
import { sortPart1 } from '../logic/topics';

export function Part1Screen() {
  const { id = '' } = useParams();
  const entry = manifest.part1.find((e) => e.id === id);
  const [attempt, setAttempt] = useState(0);
  const [round, setRound] = useState(0);
  const { data, loading, error } = useContent(() => (entry ? loadPart1(entry.id) : Promise.reject(new Error('missing'))), [entry?.id, attempt]);

  return (
    <Page skill="speaking" title={entry ? `Part 1: ${entry.topic}` : 'Topic not found'}>
      {!entry ? (
        <NotFound what="topic" />
      ) : loading ? (
        <DetailSkeleton />
      ) : error || !data ? (
        <LoadFailed title={entry.topic} error={error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : data.questions.length === 0 ? (
        <>
          <PageHeader back="/speaking" backLabel="Speaking" eyebrow="Part 1" title={data.topic} />
          <NothingYet title="No questions here yet" body="This topic is still being written. Try another one from the Speaking page." />
          <div className="mt-5 flex justify-center">
            <Button to="/speaking" variant="primary">
              Back to Speaking
            </Button>
          </div>
        </>
      ) : (
        <Part1Practice key={`${data.id}-${round}`} topic={data} onRestart={() => setRound((n) => n + 1)} />
      )}
    </Page>
  );
}

function Part1Practice({ topic, onRestart }: { topic: SpeakingPart1; onRestart: () => void }) {
  const examiner = useExaminer();
  const reduced = useReducedMotion();
  const { takes, keep } = useTakes();
  const { record, saved } = useRecordOnce();
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const total = topic.questions.length;
  const q = topic.questions[Math.min(index, total - 1)];
  const answered = topic.questions.filter((_, i) => takes[`q${i}`]).length;
  const nextTopic = useMemo(() => {
    const list = sortPart1(manifest.part1);
    const at = list.findIndex((e) => e.id === topic.id);
    return list[(at + 1) % list.length];
  }, [topic.id]);

  useAutoSay(examiner, q?.q, finished ? null : index);

  const go = (to: number) => {
    examiner.stop();
    setIndex(to);
    window.scrollTo?.({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };
  const finish = () => {
    examiner.stop();
    play('complete');
    setFinished(true);
    window.scrollTo?.({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  const items: WrapUpItem[] = topic.questions.map((x, i) => ({ key: `q${i}`, question: x.q, part: 1, take: takes[`q${i}`] }));
  const header = (
    <PageHeader
      back="/speaking"
      backLabel="Speaking"
      eyebrow={topic.frame === 'core' ? 'Part 1 · Opening topic' : 'Part 1 · Everyday topic'}
      title={topic.topic}
      subtitle={finished ? (answered > 0 ? 'Well done. Here is how your answers went.' : 'Here is your round so far.') : `${total} questions. Listen, answer in two or three sentences (about 20 to 30 seconds), then compare.`}
      actions={finished ? undefined : <VoiceSwitch examiner={examiner} />}
      art={<TopicTile id={topic.id} topic={topic.topic} size={112} className="h-auto w-24 sm:w-28" />}
    />
  );

  if (finished) {
    return (
      <>
        {header}
        <div className="mx-auto max-w-3xl">
          <WrapUp
            items={items}
            target={1}
            onBack={() => { setFinished(false); setIndex(0); }}
            saved={saved !== null}
            savedBand={saved?.band ?? null}
            onSave={(r, s) =>
              record({ refId: topic.id, title: `Part 1: ${topic.topic}`, mode: 'part1', band: r?.band, correct: s.answers, total, detail: { answered: s.answers, onTarget: s.onTarget, speakingSeconds: s.seconds, criteria: r?.criteria } })
            }
            next={
              <>
                {nextTopic && nextTopic.id !== topic.id ? (
                  <Button to={`/speaking/part1/${nextTopic.id}`} variant="primary" iconRight={ArrowRight}>
                    Next topic: {nextTopic.topic}
                  </Button>
                ) : null}
                <Button variant="soft" icon={RotateCcw} onClick={onRestart}>
                  Practise again
                </Button>
                <Button to="/speaking" variant="ghost">
                  Back to Speaking
                </Button>
              </>
            }
          />
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
        <div className="min-w-0">
          <ProgressBar value={index + 1} max={total} label={`Question ${index + 1} of ${total}`} className="mb-4" />
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={index}
              initial={reduced ? false : { opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: -24 }}
              transition={{ duration: 0.22 }}
            >
              {q ? (
                <QuestionPractice
                  id={`${topic.id}-${index}`}
                  index={index}
                  total={total}
                  question={q.q}
                  part={1}
                  examiner={examiner}
                  sample={q.sample}
                  tip={q.tip}
                  terms={topic.vocabulary}
                  take={takes[`q${index}`]}
                  onRecorded={(r) => {
                    keep(`q${index}`, r);
                    play('correct');
                  }}
                  revealed={Boolean(revealed[index])}
                  onReveal={() => setRevealed((m) => ({ ...m, [index]: true }))}
                  eyebrow={<span className="text-muted">{topic.topic}</span>}
                />
              ) : null}
            </motion.div>
          </AnimatePresence>
          <nav aria-label="Questions" className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-5">
            <Button variant="ghost" icon={ArrowLeft} disabled={index === 0} onClick={() => go(index - 1)}>
              Back
            </Button>
            {index < total - 1 ? (
              <Button variant={takes[`q${index}`] ? 'primary' : 'soft'} size="lg" iconRight={ArrowRight} onClick={() => go(index + 1)}>
                {takes[`q${index}`] ? 'Next question' : 'Skip to next'}
              </Button>
            ) : (
              <Button variant="primary" size="lg" icon={Flag} onClick={finish}>
                Finish topic
              </Button>
            )}
          </nav>
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          <Card padding="sm" className="flex flex-col gap-1">
            <p className="flex items-center justify-between px-2 pt-1 pb-2 font-display text-base font-extrabold text-ink">
              Questions
              <Badge size="sm" tone="skill">
                {answered} / {total} answered
              </Badge>
            </p>
            <ol className="flex flex-col gap-0.5">
              {topic.questions.map((x, i) => {
                const done = Boolean(takes[`q${i}`]);
                return (
                  <li key={x.q}>
                    <button
                      type="button"
                      onClick={() => go(i)}
                      aria-current={i === index ? 'step' : undefined}
                      className={cx(
                        'flex w-full items-start gap-2.5 rounded-2xl px-2 py-2 text-left text-sm transition-colors',
                        i === index ? 'bg-skill-soft font-semibold text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink',
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cx('tabular mt-px grid size-6 shrink-0 place-items-center rounded-full text-xs font-extrabold', done ? 'bg-good text-white' : i === index ? 'bg-skill text-white' : 'bg-surface-3 text-muted')}
                      >
                        {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                      </span>
                      <span className="min-w-0 leading-snug">{x.q}</span>
                      {done ? <span className="sr-only">(answered)</span> : null}
                    </button>
                  </li>
                );
              })}
            </ol>
          </Card>
          <VocabList terms={topic.vocabulary} title="Words for this topic" />
        </aside>
      </div>
    </>
  );
}
