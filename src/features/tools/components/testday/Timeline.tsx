import { useState } from 'react';
import { motion } from 'motion/react';
import { BookOpen, Flag, Headphones, Mic, PenLine, UserCheck, type LucideIcon } from 'lucide-react';
import { Card, Input, cx, useReducedMotion } from '@/ui';
import { computerFacts, sectionMinutes } from '../../logic/facts';
import { clockTime, formatMinutes, parseClock, sessionTimeline, type TimelineStep } from '../../logic/testDay';

/** Research notes end in a citation such as "(2021 IDP article)"; learners do not need it. */
const plain = (value: string) =>
  value
    .replace(/the candidate is\b/gi, 'you are')
    .replace(/the candidate\b/gi, 'you')
    .replace(/\s*\([^)]*(?:article|data|\d{4})[^)]*\)\s*\.?$/i, '').replace(/\.?$/, '.');

const STEP_LOOK: Record<TimelineStep['id'], { icon: LucideIcon; scope: string }> = {
  checkin: { icon: UserCheck, scope: 'skill-brand' },
  listening: { icon: Headphones, scope: 'skill-listening' },
  reading: { icon: BookOpen, scope: 'skill-reading' },
  writing: { icon: PenLine, scope: 'skill-writing' },
  finish: { icon: Flag, scope: 'skill-mock' },
};

/** Clock-time timeline of the computer test from a start time the learner can change. */
export function Timeline() {
  const reduce = useReducedMotion();
  const [start, setStart] = useState('09:00');
  const minutes = sectionMinutes();
  const steps = sessionTimeline(minutes);
  const startMin = parseClock(start) ?? 9 * 60;
  const facts = computerFacts();
  const written = minutes.listening + minutes.listeningCheck + minutes.reading + minutes.writing;
  const [sLow, sHigh] = minutes.speaking;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:items-start">
      <Card padding="lg">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <p className="max-w-sm text-[0.9375rem] text-muted">
            Listening, Reading and Writing run back to back: about <strong className="text-ink">{formatMinutes(written)}</strong> with no break.
          </p>
          <Input type="time" label="Start time" value={start} onValueChange={setStart} className="w-36" />
        </div>
        <ol className="relative">
          {steps.map((step, i) => {
            const look = STEP_LOOK[step.id];
            const Icon = look.icon;
            const last = i === steps.length - 1;
            return (
              <motion.li
                key={step.id}
                initial={reduce ? false : { opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.06 }}
                className={cx(look.scope, 'relative grid grid-cols-[3.5rem_2.75rem_minmax(0,1fr)] gap-3 pb-6 last:pb-0')}
              >
                <span className="pt-2.5 text-right font-display text-sm font-extrabold tabular text-ink">{clockTime(startMin + step.offset)}</span>
                <span className="relative flex justify-center">
                  {last ? null : <span aria-hidden="true" className="absolute top-11 -bottom-6 w-0.5 rounded-full bg-line" />}
                  <span aria-hidden="true" className="relative grid size-11 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card">
                    <Icon className="size-5" />
                  </span>
                </span>
                <div className="min-w-0 pt-1">
                  <p className="flex flex-wrap items-baseline gap-x-2 font-display text-base font-extrabold text-ink">
                    {step.title}
                    {step.minutes > 0 ? <span className="text-sm font-semibold text-skill-ink">{formatMinutes(step.minutes)}</span> : null}
                  </p>
                  <p className="mt-0.5 text-pretty text-[0.9375rem] leading-relaxed text-muted">{step.detail}</p>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </Card>

      <div className="flex flex-col gap-4">
        <Card tone="soft" padding="md" className="skill-speaking">
          <p className="flex items-center gap-2 font-display text-base font-extrabold text-ink">
            <Mic aria-hidden="true" className="size-5 text-skill-ink" /> Speaking
          </p>
          <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">
            {sLow === sHigh ? `${sLow}` : `${sLow} to ${sHigh}`} minutes, face to face with an examiner. Often the same day, before or after the written test; some centres book it within a week. Bring your ID again.
          </p>
        </Card>
        {facts.tools || facts.writingEditor || facts.results ? (
          <Card tone="soft" padding="md">
            <p className="font-display text-base font-extrabold text-ink">On the computer</p>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-muted">
              {facts.writingEditor ? <li>{plain(facts.writingEditor)}</li> : null}
              {facts.breaks ? <li>{plain(facts.breaks)}</li> : null}
              {facts.timer ? <li>The on-screen clock {plain(facts.timer).replace(/^Flashes/, 'flashes')}</li> : null}
              {facts.results ? <li>Results arrive {plain(facts.results)}</li> : null}
            </ul>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
