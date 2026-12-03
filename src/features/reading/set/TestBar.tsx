import { X } from 'lucide-react';
import { Button, Card, IconButton, ProgressBar, TimerPill } from '@/ui';
import { TIMED_SECONDS } from '../logic';
import type { ReadMode, TextSize } from '../session';
import { TextSizeControl } from './TextSize';

interface TestBarProps {
  mobile: boolean;
  eyebrow: string;
  title: string;
  mode: ReadMode;
  /** Seconds to show: time left when timed, time spent when relaxed. */
  seconds: number;
  answered: number;
  total: number;
  textSize: TextSize;
  onTextSize: (size: TextSize) => void;
  onLeave: () => void;
}

/** The exam header while reading: leave, the title, answered count, text size and the clock. */
export function TestBar({ mobile, eyebrow, title, mode, seconds, answered, total, textSize, onTextSize, onLeave }: TestBarProps) {
  const timer =
    mode === 'timed' ? (
      <TimerPill seconds={seconds} total={TIMED_SECONDS} label="Time left" size={mobile ? 'sm' : 'md'} />
    ) : (
      <TimerPill seconds={seconds} label="Time spent" size={mobile ? 'sm' : 'md'} />
    );

  if (mobile) {
    return (
      <div className="sticky top-0 z-30 -mx-4 flex items-center gap-2 border-b border-line/70 bg-bg/95 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6">
        <IconButton label="Save and leave" icon={X} variant="ghost" round onClick={onLeave} className="-ml-2" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[0.9375rem] font-extrabold leading-tight text-ink">{title}</h1>
          <p className="text-xs font-medium text-muted tabular">
            {answered} of {total} answered
          </p>
        </div>
        <TextSizeControl value={textSize} onChange={onTextSize} compact />
        {timer}
      </div>
    );
  }

  return (
    <Card padding="none" className="mb-4 flex items-center gap-4 px-3 py-2.5 xl:px-4">
      <Button variant="ghost" size="sm" icon={X} onClick={onLeave}>
        Save and leave
      </Button>
      <span aria-hidden="true" className="h-8 w-px bg-line" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.8125rem] font-semibold text-skill-ink">{eyebrow}</p>
        <h1 className="truncate font-display text-lg font-extrabold leading-tight tracking-tight text-ink">{title}</h1>
      </div>
      <ProgressBar value={answered} max={total} size="sm" label="Answered" showValue={`${answered} of ${total}`} className="w-44 max-xl:hidden" />
      <TextSizeControl value={textSize} onChange={onTextSize} />
      {timer}
    </Card>
  );
}
