/**
 * One examiner question to practise: the question card (examiner, "hear it again", the Part 3 function and starter
 * frames), the recorder, the learner's earlier take when they come back to a question, and the sample answer with
 * its tip once revealed. Navigation between questions belongs to the screen.
 */
import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AudioLines, Eye, Square, Volume2 } from 'lucide-react';
import { VoiceRecorder, type VoiceRecording } from '@/engine/audio';
import { Button, Card, cx, useReducedMotion } from '@/ui';
import type { Examiner } from '../hooks/useExaminer';
import type { StoredTake } from '../hooks/useTakes';
import { functionMeta } from '../logic/functions';
import { ExaminerTile } from './ExaminerTile';
import { FrameChips, FunctionTag, SampleAnswer, Tip, type Term } from './StudyBits';
import { TakePlayer } from './TakePlayer';

export interface QuestionPracticeProps {
  id: string;
  index: number;
  total: number;
  question: string;
  part: 1 | 3;
  examiner: Examiner;
  sample: string;
  tip?: string;
  /** Part 3 function (opinion, compare ...). */
  fn?: string;
  terms?: readonly Term[];
  take?: StoredTake;
  onRecorded: (recording: VoiceRecording) => void;
  revealed: boolean;
  onReveal: () => void;
  /** Small label above the question (topic, "Follow-up"). */
  eyebrow?: ReactNode;
}

const LIMITS = { 1: { max: 30, min: 10 }, 3: { max: 75, min: 30 } } as const;

export function QuestionPractice(props: QuestionPracticeProps) {
  const { id, index, total, question, part, examiner, sample, tip, fn, terms, take, onRecorded, revealed, onReveal, eyebrow } = props;
  const reduced = useReducedMotion();
  // A take that already existed when this question opened: the learner came back to it.
  const [earlier] = useState(take);
  const limits = LIMITS[part];
  const meta = fn ? functionMeta(fn) : null;

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ExaminerTile compact state={examiner.speaking ? 'speaking' : 'listening'} />
          {examiner.supported ? (
            <Button
              size="sm"
              variant="soft"
              icon={examiner.speaking ? Square : Volume2}
              onClick={() => (examiner.speaking ? examiner.stop() : void examiner.sayNow(question))}
            >
              {examiner.speaking ? 'Stop' : 'Hear it again'}
            </Button>
          ) : null}
        </div>
        <div>
          <p className="mb-1.5 flex flex-wrap items-center gap-2 text-sm font-bold text-skill-ink">
            <span className="tabular">
              Question {index + 1} of {total}
            </span>
            {eyebrow ? <span className="text-faint">·</span> : null}
            {eyebrow}
          </p>
          <h2 className="text-balance font-display text-2xl font-extrabold leading-snug tracking-tight text-ink sm:text-[1.75rem]">{question}</h2>
          {meta && fn ? (
            <div className="mt-3 flex flex-col gap-3">
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                <FunctionTag fn={fn} />
                {meta.hint}.
              </p>
              <FrameChips fn={fn} />
            </div>
          ) : (
            <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
              <AudioLines aria-hidden="true" className="size-4 text-skill" />
              Answer in two or three sentences: answer, reason, example.
            </p>
          )}
        </div>
      </Card>

      {earlier ? <TakePlayer take={earlier} label="Your earlier answer" part={part} /> : null}

      <VoiceRecorder key={id} maxSeconds={limits.max} minSeconds={limits.min} autoTranscribe onRecorded={onRecorded} />

      <AnimatePresence initial={false} mode="wait">
        {revealed ? (
          <motion.div
            key="sample"
            initial={reduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            className="flex flex-col gap-4"
          >
            <SampleAnswer text={sample} terms={terms} fn={fn} />
            {tip ? <Tip>{tip}</Tip> : null}
          </motion.div>
        ) : (
          <motion.div key="reveal" exit={reduced ? undefined : { opacity: 0 }} className={cx('flex justify-center')}>
            <Button variant="ghost" icon={Eye} onClick={onReveal}>
              {take ? 'Compare with a sample answer' : 'Show a sample answer'}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
