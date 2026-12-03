/**
 * Write: the shared WritingEditor (official minimum words, recommended minutes, draft autosave keyed by task id),
 * a way to bring back the last finished answer, and the one primary action: "Finish and check".
 */
import { History, Lightbulb, Send } from 'lucide-react';
import { WritingEditor } from '@/engine/writing';
import { Button, Card, BandBadge } from '@/ui';
import type { LastAnswer } from '../session';

export interface WriteStepProps {
  id: string;
  text: string;
  onChange: (text: string) => void;
  minWords: number;
  minutes: number;
  words: number;
  last: LastAnswer | null;
  onFinish: () => void;
  onPlan: () => void;
}

const dateLabel = (at: number): string => {
  try {
    return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
};

export function WriteStep({ id, text, onChange, minWords, minutes, words, last, onFinish, onPlan }: WriteStepProps) {
  const empty = !text.trim();
  const short = words < minWords;
  return (
    <div className="space-y-4">
      {empty && last ? (
        <Card tone="soft" padding="none" className="flex flex-wrap items-center gap-3 p-4">
          <History aria-hidden="true" className="size-5 shrink-0 text-skill-ink" />
          <p className="min-w-0 flex-1 text-sm text-ink">
            <span className="font-bold">Your last answer</span>
            <span className="text-muted"> · {last.words} words{dateLabel(last.at) ? ` · ${dateLabel(last.at)}` : ''}</span>
            {last.band !== undefined ? <BandBadge band={last.band} size="sm" className="ml-2 align-middle" /> : null}
          </p>
          <Button size="sm" variant="outline" onClick={() => onChange(last.text)}>Revise it</Button>
        </Card>
      ) : null}

      <WritingEditor
        value={text}
        onChange={onChange}
        minWords={minWords}
        targetMinutes={minutes}
        storageKey={`writing/${id}`}
        label="Your answer"
        placeholder={minWords >= 250 ? 'Start with your introduction: paraphrase the question and give your position…' : 'Start writing here…'}
      />

      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" icon={Lightbulb} onClick={onPlan} className="justify-start">Stuck? Open the plan</Button>
        <div className="flex flex-col items-stretch gap-1.5 sm:items-end">
          <Button variant="primary" size="lg" icon={Send} onClick={onFinish} disabled={empty}>
            Finish and check
          </Button>
          <p className="text-center text-xs font-medium text-muted sm:text-right">
            {empty ? 'Write something first, then we will check it.' : short ? `Under ${minWords} words loses marks, but you can still check it.` : 'You can keep editing after the checks.'}
          </p>
        </div>
      </div>
    </div>
  );
}
