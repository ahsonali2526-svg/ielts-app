/**
 * After the simulator: the answers of each part to play back (kept in memory only), a SpeechReport per part where
 * the browser transcribed anything, then SelfAssess to estimate the band, which saves the attempt once.
 */
import { ArrowRight, Clock3, Mic, RotateCcw, Target } from 'lucide-react';
import { SpeechReport } from '@/engine/audio';
import { SelfAssess, type SelfAssessResult } from '@/engine/writing';
import { Mascot, Sparkles, TrophyScene } from '@/graphics/art';
import { BandBadge, Button, Card, SectionTitle, Stat } from '@/ui';
import { TakePlayer } from '../components/TakePlayer';
import type { Takes } from '../hooks/useTakes';
import type { SimPart } from '../logic/interview';
import { plural, spokenLength, summarise, type AnswerRecord } from '../logic/session';

const PART_TITLES: Record<SimPart, string> = { 1: 'Part 1: Interview', 2: 'Part 2: Long turn', 3: 'Part 3: Discussion' };

export interface SimResultsProps {
  records: readonly AnswerRecord[];
  takes: Takes;
  early: boolean;
  saved: boolean;
  savedBand: number | null;
  onSave: (result: SelfAssessResult | null) => void;
  onAgain: () => void;
}

export function SimResults({ records, takes, early, saved, savedBand, onSave, onAgain }: SimResultsProps) {
  const all = summarise(records);
  const parts = ([1, 2, 3] as const).filter((p) => records.some((r) => r.part === p && !r.warmUp));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Card tone="gradient" padding="none" className="relative overflow-hidden">
        <div className="relative grid items-center gap-4 p-6 sm:grid-cols-[minmax(0,1fr)_200px] sm:p-8">
          <div>
            <p className="font-display text-3xl font-extrabold tracking-tight text-white">{early ? 'Test ended early' : 'That is the end of the test!'}</p>
            <p className="mt-2 text-white/90">
              {saved
                ? 'Saved to your progress. Take another test in a few days and compare.'
                : `You answered ${plural(all.answers, 'question')} and spoke for ${spokenLength(all.seconds)}. Play your answers back, then estimate your band.`}
            </p>
            {saved && savedBand !== null ? <BandBadge band={savedBand} size="lg" showLabel className="mt-4" /> : null}
          </div>
          <div aria-hidden="true" className="relative mx-auto w-40 sm:w-full">
            {saved ? <TrophyScene className="w-full" /> : <Mascot mood="cheer" size={180} animated className="h-auto w-full" />}
            <Sparkles size={34} color="#fff" className="absolute top-0 right-2" />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-3">
        <Stat icon={Mic} label="Answers" value={all.answers} tone="skill" />
        <Stat icon={Clock3} label="Speaking time" value={spokenLength(all.seconds)} tone="info" />
        <Stat icon={Target} label="Good length" value={all.onTarget} unit={all.answers > 0 ? `/ ${all.answers}` : undefined} tone="good" />
      </div>

      {parts.length === 0 ? (
        <Card tone="soft" className="text-center text-[0.9375rem] text-muted">
          No answers were given this time. Start a new test whenever you are ready.
        </Card>
      ) : null}

      {parts.map((p) => {
        const list = records.filter((r) => r.part === p && !r.warmUp);
        const s = summarise(list);
        return (
          <section key={p} aria-label={PART_TITLES[p]} className="flex flex-col gap-3">
            <SectionTitle title={PART_TITLES[p]} subtitle={`${plural(s.answers, 'answer')} · ${spokenLength(s.seconds)} · ${s.onTarget} a good length`} />
            <ol className="flex flex-col gap-3">
              {list.map((r, i) => {
                const take = takes.takes[r.id];
                return (
                  <li key={r.id}>
                    <Card padding="sm" className="flex flex-col gap-2.5">
                      <p className="flex gap-2 text-[0.9375rem] font-semibold text-ink">
                        <span className="tabular font-display font-extrabold text-skill-ink">{i + 1}.</span>
                        <span className="min-w-0">{r.question}</span>
                      </p>
                      {take ? <TakePlayer take={take} part={p} /> : null}
                    </Card>
                  </li>
                );
              })}
            </ol>
            {s.transcript ? <SpeechReport transcript={s.transcript} seconds={s.seconds} target={p} title={`${PART_TITLES[p]}: speaking snapshot`} allowTyping={false} /> : null}
          </section>
        );
      })}

      {!saved ? (
        <section aria-label="Estimate your band" className="flex flex-col gap-3">
          <SectionTitle title="Estimate your band" subtitle="Think about the whole test. Pick the row in each skill that sounds most like you." />
          <SelfAssess kind="speaking" submitLabel="Save my band" onResult={onSave} />
          <div className="flex justify-center">
            <Button variant="ghost" onClick={() => onSave(null)}>
              Save without a band
            </Button>
          </div>
        </section>
      ) : (
        <div className="flex flex-wrap justify-center gap-3">
          <Button variant="primary" icon={RotateCcw} onClick={onAgain}>
            Take another test
          </Button>
          <Button to="/speaking" variant="soft" iconRight={ArrowRight}>
            Back to Speaking
          </Button>
        </div>
      )}
    </div>
  );
}
