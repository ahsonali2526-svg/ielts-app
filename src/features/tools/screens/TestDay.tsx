import { useState } from 'react';
import { CalendarClock, ClipboardCheck, Pencil } from 'lucide-react';
import { Mascot, StarField, type MascotMood } from '@/graphics/art';
import { formatDate } from '@/lib/dates';
import { useProfile } from '@/store';
import { Button, Card, Page, PageHeader, SectionTitle } from '@/ui';
import { Checklist } from '../components/testday/Checklist';
import { Timeline } from '../components/testday/Timeline';
import { TestDateField } from '../components/TestDateField';
import { SourceNote } from '../components/SourceNote';
import { useDoneMap } from '../logic/done';
import { countdown, phaseTip, type CountdownPhase } from '../logic/testDay';

const MOOD: Record<CountdownPhase, MascotMood> = {
  none: 'think', past: 'proud', today: 'cheer', tomorrow: 'sleep', week: 'wink', fortnight: 'write', month: 'read', far: 'happy',
};

/** `/tools/test-day`: countdown to the saved date, the packing checklist and the timeline of the day. */
export function TestDay() {
  const testDate = useProfile((s) => s.profile.testDate);
  const done = useDoneMap();
  const [editing, setEditing] = useState(false);
  const cd = countdown(testDate);
  const tip = phaseTip(cd);
  const showForm = editing || cd.days === null;

  return (
    <Page skill="speaking" title="Test day">
      <PageHeader
        back="/tools"
        backLabel="Tools"
        eyebrow="Test day"
        eyebrowIcon={ClipboardCheck}
        title="Ready for the big day"
        subtitle="A countdown, a checklist to tick off and how the day runs, so nothing takes you by surprise."
      />

      <Card tone="gradient" padding="lg" className="relative overflow-hidden">
        <StarField className="pointer-events-none absolute inset-0 opacity-50" count={40} />
        <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <Mascot mood={MOOD[cd.phase]} size={128} animated className="shrink-0" />
          <div className="min-w-0 flex-1">
            {cd.days !== null && cd.days > 0 ? (
              <div className="flex items-end justify-center gap-3 sm:justify-start" aria-label={`${cd.days} days to go`}>
                {cd.weeks > 0 ? <Unit value={cd.weeks} label={cd.weeks === 1 ? 'week' : 'weeks'} /> : null}
                {cd.extra > 0 || cd.weeks === 0 ? <Unit value={cd.extra} label={cd.extra === 1 ? 'day' : 'days'} /> : null}
                {cd.weeks > 0 ? <span className="pb-2 text-sm font-semibold text-on-brand/85">{cd.days} days in all</span> : null}
              </div>
            ) : null}
            <p className="mt-2 font-display text-2xl font-extrabold tracking-tight">{tip.title}</p>
            <p className="mt-1 max-w-xl text-pretty text-[0.9375rem] leading-relaxed text-on-brand/90">{tip.body}</p>
            {testDate && !showForm ? (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-on-brand/15 px-3 py-1.5 text-sm font-semibold">
                  <CalendarClock aria-hidden="true" className="size-4" /> {formatDate(testDate, 'long')}
                </span>
                <Button variant="soft" size="sm" icon={Pencil} onClick={() => setEditing(true)}>
                  Change date
                </Button>
              </div>
            ) : null}
          </div>
        </div>
        {showForm ? (
          <div className="relative mt-5 rounded-2xl bg-surface p-4 text-ink shadow-card [text-shadow:none]">
            <TestDateField submitLabel={testDate ? 'Save new date' : 'Start the countdown'} allowClear onSaved={() => setEditing(false)} />
          </div>
        ) : null}
      </Card>

      <section aria-labelledby="td-check" className="mt-10">
        <SectionTitle title={<span id="td-check">Your checklist</span>} subtitle="What to pack, the night before and the morning itself." />
        <Checklist done={done} />
      </section>

      <section aria-labelledby="td-time" className="mt-10">
        <SectionTitle title={<span id="td-time">How the day runs</span>} subtitle="The computer test, with times from your start. Check your own booking for the exact times." />
        <Timeline />
      </section>

      <SourceNote className="mt-10" title="Your centre has the final word">
        Rules differ a little between centres and countries. Read the instructions in your booking email the week before.
      </SourceNote>
    </Page>
  );
}

function Unit({ value, label }: { value: number; label: string }) {
  return (
    <span className="flex flex-col items-center rounded-2xl bg-on-brand/15 px-4 py-2">
      <span className="font-display text-4xl font-extrabold tabular leading-none">{value}</span>
      <span className="text-xs font-bold">{label}</span>
    </span>
  );
}
