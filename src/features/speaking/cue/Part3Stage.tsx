/**
 * Part 3 after a cue card: one discussion question at a time, each with its function tag (opinion, compare ...),
 * starter frames, a recorder (up to 75 seconds) and the sample answer.
 */
import { useState } from 'react';
import { ArrowLeft, ArrowRight, Flag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { CueCard } from '@/content';
import { play } from '@/lib/sound';
import { Button, Dots, useReducedMotion } from '@/ui';
import { QuestionPractice } from '../components/QuestionPractice';
import { useAutoSay } from '../hooks/useAutoSay';
import type { Examiner } from '../hooks/useExaminer';
import type { Takes } from '../hooks/useTakes';

export function Part3Stage({ card, examiner, takes, onFinish }: { card: CueCard; examiner: Examiner; takes: Takes; onFinish: () => void }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const total = card.part3.length;
  const q = card.part3[Math.min(index, total - 1)];
  useAutoSay(examiner, q?.q, index);

  const go = (to: number) => {
    examiner.stop();
    setIndex(to);
    window.scrollTo?.({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="font-display text-sm font-extrabold tracking-wide text-skill-ink uppercase">Part 3 · Discussion</p>
        <Dots count={total} current={index} onSelect={go} noun="Question" />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={index} initial={reduced ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={reduced ? undefined : { opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
          {q ? (
            <QuestionPractice
              id={`${card.id}-p3-${index}`}
              index={index}
              total={total}
              question={q.q}
              part={3}
              fn={q.function}
              examiner={examiner}
              sample={q.sample}
              take={takes.takes[`p3-${index}`]}
              onRecorded={(r) => {
                takes.keep(`p3-${index}`, r);
                play('correct');
              }}
              revealed={Boolean(revealed[index])}
              onReveal={() => setRevealed((m) => ({ ...m, [index]: true }))}
            />
          ) : null}
        </motion.div>
      </AnimatePresence>
      <nav aria-label="Part 3 questions" className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-5">
        <Button variant="ghost" icon={ArrowLeft} disabled={index === 0} onClick={() => go(index - 1)}>
          Back
        </Button>
        {index < total - 1 ? (
          <Button variant={takes.takes[`p3-${index}`] ? 'primary' : 'soft'} size="lg" iconRight={ArrowRight} onClick={() => go(index + 1)}>
            {takes.takes[`p3-${index}`] ? 'Next question' : 'Skip to next'}
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            icon={Flag}
            onClick={() => {
              examiner.stop();
              onFinish();
            }}
          >
            Finish the card
          </Button>
        )}
      </nav>
    </div>
  );
}
