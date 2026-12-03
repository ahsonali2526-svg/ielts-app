/** Pieces of the Writing hub: the "your writing" numbers and the intro line for each tab. */
import { useMemo } from 'react';
import { Award, ChartColumn, CircleCheck, Clock, Feather, FilePen, Layers, Mail, ScrollText, type LucideIcon } from 'lucide-react';
import { manifest } from '@/content';
import { useBands, useGame, useProgress } from '@/store';
import { Badge, Button, Card, Stat, formatBand } from '@/ui';
import { doneCount, type HubTab } from './hub';

export function HubStats() {
  const done = useProgress((s) => s.done);
  const drafts = useProgress((s) => s.drafts);
  const words = useGame((s) => s.counters['writing.words'] ?? 0);
  const band = useBands().writing;
  const ids = useMemo(() => [...manifest.task1, ...manifest.letters, ...manifest.task2].map((e) => e.id), []);
  const finished = doneCount(ids, done);
  const draftCount = useMemo(() => Object.entries(drafts).filter(([k, d]) => k.startsWith('writing/') && d.text.trim()).length, [drafts]);
  return (
    <Card padding="none" className="grid grid-cols-2 divide-line/70 overflow-hidden sm:grid-cols-4 sm:divide-x">
      <Stat bare layout="row" icon={CircleCheck} tone="good" value={finished} unit={`/ ${ids.length}`} label="tasks finished" className="border-b border-r border-line/70 p-4 sm:border-0 sm:p-5" />
      <Stat bare layout="row" icon={Feather} tone="skill" value={words.toLocaleString('en-GB')} label="words written" className="border-b border-line/70 p-4 sm:border-0 sm:p-5" />
      <Stat bare layout="row" icon={Award} tone="gold" value={band === null ? '–' : formatBand(band)} label="writing band" hint={band === null ? 'Mark an answer to see it' : 'Your own estimate'} className="border-r border-line/70 p-4 sm:border-0 sm:p-5" />
      <Stat bare layout="row" icon={FilePen} tone="warn" value={draftCount} label={draftCount === 1 ? 'draft saved' : 'drafts saved'} className="p-4 sm:p-5" />
    </Card>
  );
}

interface Intro {
  icon: LucideIcon;
  title: string;
  body: string;
  minutes?: number;
  words?: number;
  count: number;
  noun: string;
}

const INTROS: Record<HubTab, () => Intro> = {
  task1: () => ({ icon: ChartColumn, title: 'Academic Task 1', body: 'Describe a chart, table, process or map in your own words. Start with a clear overview.', minutes: 20, words: 150, count: manifest.task1.length, noun: 'visuals' }),
  letters: () => ({ icon: Mail, title: 'General Training Task 1', body: 'Write a letter for a real-life situation, cover all three points and keep the right tone.', minutes: 20, words: 150, count: manifest.letters.length, noun: 'letters' }),
  task2: () => ({ icon: ScrollText, title: 'Task 2, both tests', body: 'Give and support a clear position in a full essay. It counts twice as much as Task 1.', minutes: 40, words: 250, count: manifest.task2.length, noun: 'questions' }),
  samples: () => ({ icon: Layers, title: 'Band samples', body: 'The same question answered at three levels, with notes on what holds each one back.', count: manifest.bandSamples.length, noun: 'sets' }),
};

export function TabIntro({ tab }: { tab: HubTab }) {
  const intro = INTROS[tab]();
  return (
    <div className="mb-5 mt-5 flex items-start gap-3.5 sm:items-center">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[0_8px_18px_-10px_var(--skill)]">
        <intro.icon aria-hidden="true" className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">{intro.title}</h2>
          <span className="flex flex-wrap gap-1.5">
            {intro.minutes ? <Badge size="sm" tone="neutral" icon={Clock}>{intro.minutes} min</Badge> : null}
            {intro.words ? <Badge size="sm" tone="neutral">{intro.words}+ words</Badge> : null}
            <Badge size="sm" tone="skill">{intro.count} {intro.noun}</Badge>
          </span>
        </div>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">{intro.body}</p>
      </div>
      {tab === 'samples' && manifest.bandSamples.length ? (
        <Button variant="ghost" size="sm" to="/writing/samples" className="max-sm:hidden">Full list</Button>
      ) : null}
    </div>
  );
}
