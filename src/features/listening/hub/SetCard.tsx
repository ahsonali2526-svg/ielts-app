/**
 * One recording on the hub: topic art, part, title, blurb, question types, accents, length, a map marker and the
 * learner's status (best score, in progress or new). The whole card is a link to the set.
 */
import { AudioLines, Check, Clock3, MapPinned, PencilLine, Sparkle } from 'lucide-react';
import type { ListeningEntry } from '@/content';
import { accentLabel, durationLabel } from '@/engine/audio';
import { QUESTION_TYPE_META } from '@/engine/questions';
import { TopicArt } from '@/graphics/art';
import { Badge, Card } from '@/ui';
import { bestScore, listText, PART_META } from '../logic/catalogue';
import { setHref } from '../logic/run';

export interface SetCardProps {
  entry: ListeningEntry;
  /** Best score 0..1, undefined when never finished. */
  bestPct?: number;
  /** Questions answered in a saved, unfinished attempt. */
  inProgress?: number;
}

export function SetCard({ entry, bestPct, inProgress }: SetCardProps) {
  const part = PART_META[entry.part];
  const accents = listText([...new Set(entry.accents)].map((a) => accentLabel(a)));
  const types = [...new Set(entry.types)];
  return (
    <Card to={setHref(entry.id)} padding="none" className="flex h-full flex-col gap-3 p-5" aria-label={`${part.label}: ${entry.title}`}>
      <div className="flex items-start gap-3.5">
        <TopicArt topic={entry.topic} size={48} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[0.8125rem] font-bold text-skill-ink">
            <span>{part.label}</span>
            <span aria-hidden="true" className="text-faint">·</span>
            <span className="truncate font-semibold text-muted">{part.short}</span>
            {entry.hasMap ? (
              <span className="ml-0.5 inline-flex items-center text-skill" title="Includes a map">
                <MapPinned aria-hidden="true" className="size-4" />
                <span className="sr-only">Includes a map</span>
              </span>
            ) : null}
          </p>
          <h3 className="mt-0.5 text-pretty font-display text-[1.0625rem] font-extrabold leading-snug tracking-tight text-ink">{entry.title}</h3>
        </div>
        <Status bestPct={bestPct} inProgress={inProgress} questions={entry.questions} />
      </div>
      <p className="line-clamp-2 text-[0.9375rem] leading-relaxed text-muted">{entry.blurb}</p>
      <ul aria-label="Question types" className="flex flex-wrap gap-1.5">
        {types.map((t) => (
          <li key={t}>
            <Badge tone="neutral" size="sm">
              {QUESTION_TYPE_META[t].short}
            </Badge>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/70 pt-3 text-sm text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Clock3 aria-hidden="true" className="size-4 text-faint" />
          {durationLabel(entry.seconds)}
        </span>
        <span className="tabular">{entry.questions} questions</span>
        {accents ? (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <AudioLines aria-hidden="true" className="size-4 shrink-0 text-faint" />
            <span className="truncate">{accents}</span>
          </span>
        ) : null}
      </div>
    </Card>
  );
}

function Status({ bestPct, inProgress, questions }: { bestPct?: number; inProgress?: number; questions: number }) {
  if (inProgress && inProgress > 0) {
    return (
      <Badge tone="warn" size="sm" icon={PencilLine} className="shrink-0 tabular">
        <span className="sr-only">In progress, answered </span>
        {inProgress}/{questions}
      </Badge>
    );
  }
  if (bestPct !== undefined) {
    return (
      <Badge tone="good" size="sm" icon={Check} className="shrink-0 tabular">
        <span className="sr-only">Best score </span>
        {bestScore(bestPct, questions)}
      </Badge>
    );
  }
  return (
    <Badge tone="skill" size="sm" icon={Sparkle} className="shrink-0">
      New
    </Badge>
  );
}
