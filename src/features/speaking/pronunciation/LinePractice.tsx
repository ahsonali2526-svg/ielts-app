/**
 * One line at a time with previous / next / shuffle, for the tongue twister and shadowing tabs. The line itself is
 * drawn by `render`; listening and recording sit underneath.
 */
import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Shuffle, Snail } from 'lucide-react';
import { SpeakButton } from '@/engine/audio';
import { useProgress } from '@/store';
import { Badge, Button, Card, IconButton } from '@/ui';
import { RecordCompare } from './RecordCompare';

export interface PracticeLine {
  id: string;
  text: string;
  focus: string;
}

export function LinePractice<T extends PracticeLine>({ lines, kind, render, hint, onKept }: { lines: readonly T[]; kind: string; render: (line: T) => ReactNode; hint: ReactNode; onKept: (line: T) => void }) {
  const [at, setAt] = useState(0);
  const done = useProgress((s) => s.done);
  const line = lines[Math.min(at, lines.length - 1)];
  if (!line) return null;
  const go = (i: number) => setAt(((i % lines.length) + lines.length) % lines.length);
  const key = `speaking/${kind}/${line.id}`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Card className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="skill" className="tabular">
            {at + 1} of {lines.length}
          </Badge>
          <div className="flex items-center gap-1">
            {done[key] ? <Badge tone="good" size="sm">Practised</Badge> : null}
            <IconButton label="Previous" icon={ArrowLeft} variant="ghost" onClick={() => go(at - 1)} />
            <IconButton label="Pick one at random" icon={Shuffle} variant="ghost" onClick={() => go(Math.floor(Math.random() * lines.length))} />
            <IconButton label="Next" icon={ArrowRight} variant="ghost" onClick={() => go(at + 1)} />
          </div>
        </div>
        <div className="animate-rise" key={line.id}>
          {render(line)}
        </div>
        <p className="text-sm text-muted">
          <span className="font-bold text-ink">Focus: </span>
          {line.focus}
        </p>
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <SpeakButton text={line.text} label="Listen" variant="solid" size="lg" />
          <SpeakButton text={line.text} label="Listen slowly" rate={0.7} size="lg" />
          <span className="flex items-center gap-1.5 text-sm text-muted">
            Listen at normal speed, or slowly <Snail aria-hidden="true" className="size-4" />
          </span>
        </div>
        <p className="text-[0.9375rem] text-muted">{hint}</p>
      </Card>
      <RecordCompare
        id={line.id}
        text={line.text}
        onKept={() => {
          useProgress.getState().markDone(key);
          onKept(line);
        }}
      />
      <div className="flex justify-end">
        <Button variant="soft" iconRight={ArrowRight} onClick={() => go(at + 1)}>
          Next line
        </Button>
      </div>
    </div>
  );
}
