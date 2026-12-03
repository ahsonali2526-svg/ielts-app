import { useState } from 'react';
import { BookOpen, Clock, Hourglass, LayoutTemplate, Pause, Play, Plus, RotateCcw, Settings, Share2, Sparkles, Trophy } from 'lucide-react';
import facts from '@/data/facts.json';
import { Badge, Button, Divider, IconButton, Kbd, PageHeader, Prose, SectionTitle, TimerPill, toast, useCountdown, useStopwatch } from '@/ui';
import { Caption, DemoCloud, Row, Section, Specimen } from '../parts';

interface BandRange {
  band: number;
  min: number;
  max: number;
}

/** "30 to 32" (or "40" for a single score) for one band in a raw-score table. */
function rawRange(table: readonly BandRange[], band: number): string {
  const row = table.find((item) => item.band === band);
  if (!row) return '–';
  return row.min === row.max ? String(row.min) : `${row.min} to ${row.max}`;
}

/* The sample table is built from the canonical facts, so the gallery never shows band data that has drifted. */
const TABLE_BANDS = [9, 8, 7, 6.5, 6, 5];
const TABLE_ROWS = TABLE_BANDS.map(
  (band) => `| ${band.toFixed(1)} | ${rawRange(facts.rawToBand.readingAcademic, band)} | ${rawRange(facts.rawToBand.readingGeneral, band)} |`,
).join('\n');

const SAMPLE_MD = `## How Reading is scored

Each correct answer earns **one mark**. Your raw score out of 40 is converted to a band. See the [guide](/guide) for the full tables, or the [official site](https://ielts.org) for test dates.

> **Tip:** there is no penalty for a wrong answer, so never leave a gap.

### What to do first

1. Skim the passage for the main idea.
2. Read the questions and underline key words.
3. Scan for names, dates and numbers.

| Band | Academic raw score | General Training raw score |
| --- | --- | --- |
${TABLE_ROWS}

Raw scores are approximate: they vary a little between test versions. Use \`TRUE\`, \`FALSE\` or \`NOT GIVEN\` exactly as written.`;

export function ContentSection() {
  const [done, setDone] = useState(0);
  const countdown = useCountdown(90, { onDone: () => setDone((value) => value + 1) });
  const stopwatch = useStopwatch();

  return (
    <Section id="layout" icon={LayoutTemplate} title="Page layout, prose and timers" blurb="The frame of every screen, long-form text, and the clocks that keep practice honest.">
      <Specimen title="PageHeader" code="title · subtitle · eyebrow · back · actions · art" wide bodyClassName="space-y-5">
        <div className="rounded-2xl border border-dashed border-line-strong p-4 sm:p-6">
          <PageHeader
            className="mb-0 sm:mb-0"
            back="/kit"
            backLabel="Reading"
            eyebrow="Academic · Passage 2"
            eyebrowIcon={BookOpen}
            title="The story of silk"
            subtitle="13 questions in about 20 minutes. Evidence for each answer is highlighted when you review."
            actions={
              <>
                <Button icon={Play}>Start</Button>
                <IconButton label="Share" icon={Share2} variant="outline" />
              </>
            }
            art={<DemoCloud />}
          />
        </div>
        <div className="rounded-2xl border border-dashed border-line-strong p-4 sm:p-6">
          <PageHeader
            className="mb-0 sm:mb-0"
            title="Your progress"
            subtitle="Scores, streaks and the mistakes worth another look."
            actions={
              <>
                <Button variant="outline" icon={Settings}>
                  Settings
                </Button>
                <Button icon={Plus}>New goal</Button>
              </>
            }
          />
        </div>
      </Specimen>

      <Specimen title="SectionTitle, Divider, Kbd" code="action={{ label, to }}">
        <SectionTitle title="Continue learning" action={{ label: 'See all', to: '/kit' }} />
        <SectionTitle icon={Trophy} title="Achievements" count={12} subtitle="Badges you have earned so far." action={{ label: 'View', onClick: () => toast('View achievements') }} />
        <SectionTitle as="h3" title="A smaller h3 title" action={<Badge tone="skill">Custom action</Badge>} />
        <Caption>Divider</Caption>
        <div className="space-y-4">
          <Divider />
          <Divider label="or" />
          <div className="flex h-8 items-center gap-3 text-sm font-medium text-muted">
            <span>Listening</span>
            <Divider vertical />
            <span>Reading</span>
            <Divider vertical />
            <span>Writing</span>
          </div>
        </div>
        <Caption>Kbd</Caption>
        <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
          Press <Kbd>Space</Kbd> to flip a card, <Kbd>1</Kbd> to <Kbd>4</Kbd> to grade it, and <Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> to submit.
        </p>
      </Specimen>

      <Specimen title="Timers" code="useCountdown · useStopwatch · TimerPill">
        <Row>
          <TimerPill seconds={3540} total={3600} />
          <TimerPill seconds={240} total={3600} />
          <TimerPill seconds={25} total={3600} />
          <TimerPill seconds={754} size="sm" />
          <TimerPill seconds={62} icon={Hourglass} warnAt={90} size="sm" />
        </Row>
        <p className="mt-2 text-sm text-muted">Calm, then amber when time is short, then red for the final stretch. Digits keep a steady width.</p>
        <Caption>Live countdown</Caption>
        <Row>
          <TimerPill seconds={countdown.seconds} total={90} warnAt={30} />
          <Button size="sm" variant={countdown.running ? 'outline' : 'skill'} icon={countdown.running ? Pause : Play} onClick={countdown.running ? countdown.pause : countdown.start} disabled={countdown.done}>
            {countdown.running ? 'Pause' : 'Start'}
          </Button>
          <Button size="sm" variant="soft" icon={Plus} onClick={() => countdown.add(30)}>
            30 s
          </Button>
          <Button size="sm" variant="ghost" onClick={() => countdown.add(-80)}>
            Skip 80 s
          </Button>
          <IconButton label="Reset countdown" icon={RotateCcw} size="sm" variant="ghost" onClick={() => countdown.reset()} />
        </Row>
        <p className="mt-2 min-h-5 text-sm font-medium text-muted" aria-live="polite">
          {countdown.done ? `Time is up. onDone has fired ${done} ${done === 1 ? 'time' : 'times'}.` : 'Clock-based, so it stays exact in a background tab.'}
        </p>
        <Caption>Live stopwatch</Caption>
        <Row>
          <TimerPill seconds={stopwatch.seconds} icon={Clock} label="Time spent" />
          <Button size="sm" variant={stopwatch.running ? 'outline' : 'skill'} icon={stopwatch.running ? Pause : Play} onClick={stopwatch.running ? stopwatch.pause : stopwatch.start}>
            {stopwatch.running ? 'Pause' : 'Start'}
          </Button>
          <IconButton label="Reset stopwatch" icon={RotateCcw} size="sm" variant="ghost" onClick={() => stopwatch.reset()} />
        </Row>
      </Specimen>

      <Specimen title="Prose" code="<Prose md={markdown} />" wide>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Prose md={SAMPLE_MD} />
          <div className="space-y-3">
            <p className="flex items-center gap-2 font-display [word-spacing:0.06em] text-sm font-extrabold text-ink">
              <Sparkles aria-hidden="true" className="size-4 text-skill" />
              What Prose takes care of
            </p>
            <ul className="space-y-2 text-sm leading-relaxed text-muted">
              <li>Headings, lists, call-outs and inline code are styled by the <code className="rounded bg-surface-3 px-1 font-mono text-xs">.prose-c9</code> tokens and pick up the skill colour.</li>
              <li>Links starting with / stay inside the app. Other links open in a new tab with safe rel attributes.</li>
              <li>Wide tables scroll sideways inside their own frame, so the page never does.</li>
              <li>Raw HTML in the source is shown as text and never run.</li>
            </ul>
            <Prose size="sm" md={'**Small size** suits explanations inside cards: `size="sm"`.'} className="rounded-2xl bg-surface-2 p-4" />
          </div>
        </div>
      </Specimen>
    </Section>
  );
}
