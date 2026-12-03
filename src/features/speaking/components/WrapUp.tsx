/**
 * The end of a practice round (a Part 1 topic, a Part 3 discussion, a cue card): headline stats, every answer to
 * play back, a SpeechReport when the browser transcribed anything, then SelfAssess for the band. Saving calls
 * `onSave` once (with the band, or null for "save without a band"), after which a small celebration shows.
 */
import { useState, type ReactNode } from 'react';
import { CircleCheck, Clock3, Mic, Target } from 'lucide-react';
import { SpeechReport } from '@/engine/audio';
import { SelfAssess, type SelfAssessResult } from '@/engine/writing';
import { Mascot, Sparkles } from '@/graphics/art';
import type { SpeakingPart } from '@/lib/speech';
import { BandBadge, Button, Card, SectionTitle, Stat } from '@/ui';
import type { StoredTake } from '../hooks/useTakes';
import { spokenLength, summarise, type AnswerRecord } from '../logic/session';
import { TakePlayer } from './TakePlayer';

export interface WrapUpItem {
  key: string;
  question: string;
  part: SpeakingPart;
  take?: StoredTake;
  /** Small label above the question (topic, Part 3 function). */
  label?: ReactNode;
}

export interface WrapUpProps {
  items: readonly WrapUpItem[];
  /** Part whose timing target the report uses. */
  target: SpeakingPart;
  onSave: (result: SelfAssessResult | null, summary: ReturnType<typeof summarise>) => void;
  saved: boolean;
  savedBand?: number | null;
  /** Buttons shown after saving (next topic, back to the hub). */
  next: ReactNode;
  title?: string;
  /** Offered when nothing was answered: go back to the questions. */
  onBack?: () => void;
}

export function toRecords(items: readonly WrapUpItem[]): AnswerRecord[] {
  return items
    .filter((i) => i.take)
    .map((i) => ({ id: i.key, part: i.part, question: i.question, seconds: i.take?.seconds ?? 0, transcript: i.take?.transcript, recorded: Boolean(i.take?.recorded) }));
}

export function WrapUp({ items, target, onSave, saved, savedBand = null, next, title = 'How it went', onBack }: WrapUpProps) {
  const summary = summarise(toRecords(items));
  const [showAssess, setShowAssess] = useState(summary.answers > 0);

  return (
    <div className="flex flex-col gap-6">
      {saved ? (
        <Card tone="gradient" className="relative flex flex-col items-center gap-3 overflow-hidden text-center sm:flex-row sm:text-left">
          <Sparkles size={36} color="#fff" className="absolute top-3 right-4" />
          <Mascot mood="cheer" size={120} animated className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl font-extrabold tracking-tight text-white">Saved. Lovely speaking!</p>
            <p className="mt-1 text-white/90">
              {savedBand !== null ? 'Your own estimate is in your progress. Come back tomorrow and try to beat it.' : 'Your practice time is in your progress.'}
            </p>
          </div>
          {savedBand !== null ? <BandBadge band={savedBand} size="lg" showLabel className="shrink-0" /> : null}
        </Card>
      ) : null}

      <section aria-label={title}>
        <SectionTitle title={title} subtitle={summary.answers > 0 ? 'Play your answers back. Listen for hesitation, linking words and how natural you sound.' : undefined} />
        <div className="grid grid-cols-3 gap-3">
          <Stat icon={Mic} label="Answers" value={summary.answers} unit={`/ ${items.length}`} tone="skill" />
          <Stat icon={Clock3} label="Speaking time" value={spokenLength(summary.seconds)} tone="info" />
          <Stat icon={Target} label="Good length" value={summary.onTarget} unit={summary.answers > 0 ? `/ ${summary.answers}` : undefined} tone="good" />
        </div>
        <ol className="mt-4 flex flex-col gap-3">
          {items.map((item, i) => (
            <li key={item.key}>
              <Card padding="sm" className="flex flex-col gap-2.5">
                <p className="flex flex-wrap items-baseline gap-x-2 text-[0.9375rem] font-semibold text-ink">
                  <span className="tabular font-display font-extrabold text-skill-ink">{i + 1}.</span>
                  {item.label ? <span className="text-sm font-bold text-muted">{item.label}</span> : null}
                  <span className="min-w-0">{item.question}</span>
                </p>
                {item.take ? <TakePlayer take={item.take} part={item.part} /> : <p className="text-sm text-muted">Skipped</p>}
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {summary.transcript ? <SpeechReport transcript={summary.transcript} seconds={summary.seconds} target={target} title="Your speaking snapshot" /> : null}

      {!saved ? (
        showAssess ? (
          <section aria-label="Estimate your band" className="flex flex-col gap-3">
            <SectionTitle title="Estimate your band" subtitle="Listen to yourself once more, then pick the row that sounds most like you. Be honest: it is only for you." />
            <SelfAssess kind="speaking" submitLabel="Save my band" onResult={(r) => onSave(r, summary)} />
            <div className="flex justify-center">
              <Button variant="ghost" icon={CircleCheck} onClick={() => onSave(null, summary)}>
                Save without a band
              </Button>
            </div>
          </section>
        ) : (
          <Card tone="soft" className="flex flex-col items-center gap-3 text-center">
            <p className="text-[0.9375rem] text-muted">You have not answered any questions yet. Go back and try a few out loud: it only takes a minute each.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {onBack ? <Button variant="primary" onClick={onBack}>Answer the questions</Button> : null}
              <Button variant="soft" onClick={() => setShowAssess(true)}>Rate myself anyway</Button>
              <Button variant="ghost" onClick={() => onSave(null, summary)}>Save and finish</Button>
            </div>
          </Card>
        )
      ) : (
        <div className="flex flex-wrap justify-center gap-3">{next}</div>
      )}
    </div>
  );
}
