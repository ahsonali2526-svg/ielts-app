import { useState } from 'react';
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, Compass, GraduationCap, Headphones, HelpCircle, LayoutGrid, List, Mic, PenLine, Timer } from 'lucide-react';
import { Accordion, Badge, Button, Dots, IconButton, Kbd, Segmented, Stepper, TabPanel, Tabs } from '@/ui';
import { Caption, Row, Section, Specimen } from '../parts';

type Skill = 'listening' | 'reading' | 'writing' | 'speaking';
type History = 'all' | 'tests' | 'mistakes' | 'badges';

const PANEL_COPY: Record<Skill, string> = {
  listening: 'Four parts, 40 questions, about 30 minutes. You hear each recording once.',
  reading: 'Three passages, 40 questions, 60 minutes. No extra time to transfer answers.',
  writing: 'Two tasks in 60 minutes. Task 2 carries twice the weight of Task 1.',
  speaking: 'An 11 to 14 minute interview in three parts with an examiner.',
};

const FAQ = [
  { id: 'score', icon: GraduationCap, title: 'How is the overall band worked out?', content: 'It is the average of your four skill bands, rounded to the nearest half band. An average ending in .25 rounds up to the next half band, and .75 rounds up to the next whole band.' },
  { id: 'time', icon: Timer, title: 'How long is the test?', content: 'About 2 hours 45 minutes. Listening, Reading and Writing are taken in one sitting with no breaks. Speaking may be on the same day or up to a week before or after.' },
  { id: 'retake', icon: CalendarDays, title: 'Can I retake one skill?', content: 'Some test centres offer One Skill Retake for computer-delivered tests. Check with your centre and with the organisation that needs your score.' },
];

export function NavigationSection() {
  const [skill, setSkill] = useState<Skill>('reading');
  const [history, setHistory] = useState<History>('all');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [module, setModule] = useState<'academic' | 'general'>('academic');
  const [speed, setSpeed] = useState<'0.8' | '1.0' | '1.2'>('1.0');
  const [card, setCard] = useState(2);
  const [step, setStep] = useState(1);

  return (
    <Section id="navigation" icon={Compass} title="Tabs and steps" blurb="Ways to move around: every one works with the arrow keys and keeps a single tab stop.">
      <Specimen title="Tabs: pill" code='<Tabs variant="pill" tabs value onChange />' wide>
        <Tabs<Skill>
          id="kit-skill-tabs"
          label="Test sections"
          value={skill}
          onChange={setSkill}
          tabs={[
            { value: 'listening', label: 'Listening', icon: Headphones },
            { value: 'reading', label: 'Reading', icon: BookOpen },
            { value: 'writing', label: 'Writing', icon: PenLine },
            { value: 'speaking', label: 'Speaking', icon: Mic },
          ]}
        />
        {(Object.keys(PANEL_COPY) as Skill[]).map((key) => (
          <TabPanel key={key} tabsId="kit-skill-tabs" value={key} active={skill === key} className="mt-4 rounded-2xl bg-surface-2 p-4 text-[0.9375rem] text-muted">
            {PANEL_COPY[key]}
          </TabPanel>
        ))}
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-sm text-muted">
          Focus a tab, then use the keys <Kbd>←</Kbd> <Kbd>→</Kbd> <Kbd>Home</Kbd> <Kbd>End</Kbd> and watch the highlight slide.
        </p>
        <Caption>Full width, small, with counts and a disabled tab</Caption>
        <Tabs<History>
          full
          size="sm"
          label="History filters"
          value={history}
          onChange={setHistory}
          tabs={[
            { value: 'all', label: 'All', count: 64 },
            { value: 'tests', label: 'Tests', count: 12 },
            { value: 'mistakes', label: 'Mistakes', count: 8 },
            { value: 'badges', label: 'Badges', disabled: true },
          ]}
        />
      </Specimen>

      <Specimen title="Tabs: underline" code='variant="underline"'>
        <Tabs<History>
          variant="underline"
          label="Progress views"
          value={history}
          onChange={setHistory}
          tabs={[
            { value: 'all', label: 'Overview' },
            { value: 'tests', label: 'History', count: 12 },
            { value: 'mistakes', label: 'Mistakes', count: 8 },
            { value: 'badges', label: 'Achievements' },
          ]}
        />
        <p className="mt-4 text-[0.9375rem] text-muted">Use underline tabs for the main views of a screen, and pill tabs for filters and modes inside a card.</p>
        <Caption>Full width, small, with icons</Caption>
        <Tabs<Skill>
          variant="underline"
          size="sm"
          full
          label="Skills"
          value={skill}
          onChange={setSkill}
          tabs={[
            { value: 'listening', label: 'Listening', icon: Headphones },
            { value: 'reading', label: 'Reading', icon: BookOpen },
            { value: 'writing', label: 'Writing', icon: PenLine },
            { value: 'speaking', label: 'Speaking', icon: Mic },
          ]}
        />
        <p className="mt-3 text-sm text-muted">This row shares its value with the pill tabs above: change one and both move.</p>
      </Specimen>

      <Specimen title="Segmented" code="<Segmented options value onChange />">
        <Row>
          <Segmented label="Module" value={module} onChange={setModule} options={[{ value: 'academic', label: 'Academic' }, { value: 'general', label: 'General Training' }]} />
          <Segmented
            label="Layout"
            size="sm"
            value={view}
            onChange={setView}
            options={[
              { value: 'grid', label: 'Grid', icon: LayoutGrid },
              { value: 'list', label: 'List', icon: List },
            ]}
          />
        </Row>
        <Caption>Full width</Caption>
        <Segmented full label="Playback speed" value={speed} onChange={setSpeed} options={[{ value: '0.8', label: '0.8×' }, { value: '1.0', label: '1.0×' }, { value: '1.2', label: '1.2×' }]} />
        <Caption>Disabled</Caption>
        <Segmented disabled label="Locked choice" value="a" onChange={() => undefined} options={[{ value: 'a', label: 'Practice' }, { value: 'b', label: 'Exam' }]} />
      </Specimen>

      <Specimen title="Dots and Stepper" code="<Dots count current /> · <Stepper steps current />" wide>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Row>
            <IconButton label="Previous card" icon={ChevronLeft} variant="outline" size="sm" round disabled={card === 0} onClick={() => setCard((value) => Math.max(0, value - 1))} />
            <Dots count={7} current={card} onSelect={setCard} noun="Card" />
            <IconButton label="Next card" icon={ChevronRight} variant="outline" size="sm" round disabled={card === 6} onClick={() => setCard((value) => Math.min(6, value + 1))} />
          </Row>
          <Row>
            <span className="text-sm text-muted">Read-only:</span>
            <Dots count={5} current={3} noun="Question" />
          </Row>
        </div>
        <Caption>Stepper (tap a finished step to go back)</Caption>
        <Stepper
          current={step}
          onSelect={setStep}
          steps={[
            { label: 'Listening', description: '30 min' },
            { label: 'Reading', description: '60 min' },
            { label: 'Writing', description: '60 min' },
            { label: 'Speaking', description: '14 min' },
          ]}
        />
        <Row className="mt-5">
          <Button size="sm" variant="outline" disabled={step === 0} onClick={() => setStep((value) => Math.max(0, value - 1))}>
            Back
          </Button>
          <Button size="sm" variant="skill" disabled={step === 4} onClick={() => setStep((value) => Math.min(4, value + 1))}>
            {step >= 3 ? 'Finish' : 'Next section'}
          </Button>
        </Row>
      </Specimen>

      <Specimen title="Accordion: separate" code='type="single"'>
        <Accordion items={FAQ} defaultOpen="score" />
      </Specimen>

      <Specimen title="Accordion: joined" code='variant="joined" type="multiple"'>
        <Accordion
          variant="joined"
          type="multiple"
          defaultOpen={['tip-1']}
          items={[
            { id: 'tip-1', icon: HelpCircle, title: 'Read the questions first', trailing: <Badge tone="skill" size="sm">Tip</Badge>, content: 'Skim the questions before the passage so you know what to look for. Underline names, dates and numbers.' },
            { id: 'tip-2', title: 'Watch the word limit', content: 'If the instructions say "no more than two words", a three-word answer is marked wrong even when the meaning is right.' },
            { id: 'tip-3', title: 'Unavailable for now', disabled: true, content: 'This panel cannot be opened.' },
          ]}
        />
      </Specimen>
    </Section>
  );
}
