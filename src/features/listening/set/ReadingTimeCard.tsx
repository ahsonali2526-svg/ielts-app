/**
 * Exam mode: a short countdown to read the questions before the recording begins, as candidates get before each
 * part on test day. The learner can start early.
 */
import { Play } from 'lucide-react';
import { Button, Card, ProgressRing } from '@/ui';
import { READING_SECONDS } from '../logic/catalogue';

export interface ReadingTimeCardProps {
  seconds: number;
  questions: number;
  onSkip: () => void;
}

export function ReadingTimeCard({ seconds, questions, onSkip }: ReadingTimeCardProps) {
  const left = Math.max(0, seconds);
  return (
    <Card padding="none" className="flex flex-col items-center gap-4 px-5 py-6 text-center sm:px-6">
      <p className="text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-skill-ink">Reading time</p>
      <ProgressRing value={(left / READING_SECONDS) * 100} size={112} thickness={10} label="Reading time left">
        <span className="font-display text-3xl font-extrabold tabular text-ink" aria-hidden="true">
          {left}
        </span>
        <span className="sr-only">{left} seconds left</span>
      </ProgressRing>
      <div>
        <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">Look at questions 1 to {questions}</h2>
        <p className="mt-1 text-[0.9375rem] text-muted">Underline key words in your head. The recording starts by itself.</p>
      </div>
      <Button variant="soft" icon={Play} onClick={onSkip}>
        I am ready, start now
      </Button>
    </Card>
  );
}
