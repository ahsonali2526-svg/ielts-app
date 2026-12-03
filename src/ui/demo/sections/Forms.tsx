import { useState } from 'react';
import { BookOpen, Briefcase, CalendarDays, GraduationCap, Mail, Rocket, TextCursorInput, Timer, User } from 'lucide-react';
import { Badge, Checkbox, Input, RadioCard, RadioCardGroup, SearchInput, Select, Slider, Switch, Textarea } from '@/ui';
import { Caption, Section, Specimen } from '../parts';

const WORDS = ['abundant', 'accurate', 'acquire', 'adequate', 'beneficial', 'coherent', 'consequence', 'decline', 'meticulous', 'significant', 'sustainable', 'widespread'];
const ACCENTS = ['British', 'American', 'Australian', 'Canadian', 'New Zealand'];

export function FormsSection() {
  const [name, setName] = useState('Sam');
  const [email, setEmail] = useState('sam@example');
  const [notes, setNotes] = useState('Some people think that universities should focus on practical skills.');
  const [accent, setAccent] = useState<string>('British');
  const [month, setMonth] = useState<string>('');
  const [query, setQuery] = useState('');
  const [settled, setSettled] = useState('');
  const [sound, setSound] = useState(true);
  const [reduce, setReduce] = useState(false);
  const [topics, setTopics] = useState({ environment: true, technology: false, health: true });
  const [module, setModule] = useState<'academic' | 'general' | null>('academic');
  const [pace, setPace] = useState<string | null>('steady');
  const [band, setBand] = useState(7);
  const [minutes, setMinutes] = useState(20);

  const topicValues = Object.values(topics);
  const allTopics = topicValues.every(Boolean);
  const someTopics = topicValues.some(Boolean) && !allTopics;
  const matches = settled ? WORDS.filter((word) => word.includes(settled.toLowerCase())) : WORDS.slice(0, 5);

  return (
    <Section id="forms" icon={TextCursorInput} title="Form controls" blurb="Large, forgiving inputs with clear labels, hints and errors. Every control works with a keyboard and a thumb.">
      <Specimen title="Input" code="label · hint · error · icon · trailing">
        <div className="space-y-4">
          <Input label="Your name" icon={User} value={name} onValueChange={setName} hint="Nimbus uses this to greet you." autoComplete="off" />
          <Input
            label="Email for your study plan"
            type="email"
            icon={Mail}
            value={email}
            onValueChange={setEmail}
            error={email.includes('.') ? undefined : 'That address looks incomplete. Add the ending, such as .com'}
            autoComplete="off"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Word limit" type="number" defaultValue={250} trailing={<span className="pr-2 text-sm font-semibold">words</span>} />
            <Input label="Test centre" placeholder="Not set yet" disabled />
          </div>
          <Input size="lg" aria-label="Answer" placeholder="Type your answer" />
        </div>
      </Specimen>

      <Specimen title="Textarea and Select" code="autoGrow · showCount · options">
        <div className="space-y-4">
          <Textarea label="Essay opening" autoGrow maxRows={8} showCount maxLength={400} value={notes} onValueChange={setNotes} hint="The box grows as you write, up to eight lines." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Listening accent" value={accent} onValueChange={setAccent} options={ACCENTS} />
            <Select
              label="Test month"
              placeholder="Choose a month"
              value={month}
              onValueChange={setMonth}
              options={['January', 'February', 'March', 'April']}
              error={month === '' ? 'Pick a month to build your plan' : undefined}
            />
          </div>
          <Select label="Daily goal" disabled defaultValue="20" options={[{ value: '20', label: '20 minutes a day' }]} />
        </div>
      </Specimen>

      <Specimen title="SearchInput" code="value · onChange · onSearch · debounce">
        <SearchInput label="Search words" placeholder="Search 3,000 words" value={query} onChange={setQuery} onSearch={setSettled} debounce={300} />
        <p className="mt-3 text-sm text-muted" aria-live="polite">
          {settled ? (
            <>
              Searched for <strong className="font-semibold text-ink">{settled}</strong> after you paused typing: {matches.length} {matches.length === 1 ? 'match' : 'matches'}.
            </>
          ) : (
            'onSearch fires 300 ms after you stop typing, at once on Enter, and when you clear the box. Esc clears it.'
          )}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {matches.map((word) => (
            <Badge key={word} tone="skill">
              {word}
            </Badge>
          ))}
          {matches.length === 0 ? <Badge tone="neutral">No words found</Badge> : null}
        </div>
        <Caption>Large, as the hero search of a list screen</Caption>
        <SearchInput size="lg" label="Search guide articles" placeholder="Search tips, rules and strategies" defaultValue="time management" />
      </Specimen>

      <Specimen title="Switch" code="checked · onChange(checked) · label · description">
        <div className="divide-y divide-line">
          <Switch className="py-2" label="Sound effects" description="A soft chime for right answers." checked={sound} onChange={setSound} />
          <Switch className="py-2" label="Reduce motion" description="Fewer animations across the app." checked={reduce} onChange={setReduce} />
          <Switch className="py-2" label="Cloud sync" description="Not available: this app stays on your device." checked={false} onChange={() => undefined} disabled />
        </div>
        <Caption>Small, and without a visible label</Caption>
        <div className="flex items-center gap-4">
          <Switch size="sm" aria-label="Autoplay audio" checked={sound} onChange={setSound} />
          <Switch aria-label="Reduce motion" checked={reduce} onChange={setReduce} />
          <span className="text-sm text-muted">Pass aria-label when there is no label prop.</span>
        </div>
      </Specimen>

      <Specimen title="Checkbox" code="checked · onChange(checked) · indeterminate">
        <Checkbox
          label="All topics"
          checked={allTopics}
          indeterminate={someTopics}
          onChange={(checked) => setTopics({ environment: checked, technology: checked, health: checked })}
        />
        <div className="ml-9">
          <Checkbox label="Environment" checked={topics.environment} onChange={(checked) => setTopics((value) => ({ ...value, environment: checked }))} />
          <Checkbox label="Technology" description="Includes artificial intelligence and social media." checked={topics.technology} onChange={(checked) => setTopics((value) => ({ ...value, technology: checked }))} />
          <Checkbox label="Health" checked={topics.health} onChange={(checked) => setTopics((value) => ({ ...value, health: checked }))} />
          <Checkbox label="Unavailable topic" disabled />
        </div>
        <Caption>On its own</Caption>
        <Checkbox label="Remember my answers on this device" description="Saved only in this browser, never sent anywhere." defaultChecked />
      </Specimen>

      <Specimen title="Slider" code="value · onChange · min · max · step · format">
        <div className="space-y-5">
          <Slider label="Target band" value={band} onChange={setBand} min={4} max={9} step={0.5} format={(value) => value.toFixed(1)} minLabel="4.0" maxLabel="9.0" />
          <Slider label="Daily goal" value={minutes} onChange={setMinutes} min={5} max={60} step={5} format={(value) => `${value} min`} bubble="always" />
          <Slider label="Volume (disabled)" value={40} onChange={() => undefined} format={(value) => `${value}%`} bubble="never" disabled />
          <div className="flex items-center gap-3 text-sm text-muted">
            <Timer aria-hidden="true" className="size-5 shrink-0 text-skill" />
            <p>The value bubble appears on hover, drag and keyboard focus (or always). Arrow keys change the value by one step.</p>
          </div>
        </div>
      </Specimen>

      <Specimen title="RadioCard" code="<RadioCardGroup value onChange> <RadioCard value title />" wide>
        <RadioCardGroup label="Which test are you taking?" value={module} onChange={setModule} columns={2}>
          <RadioCard value="academic" icon={GraduationCap} title="Academic" description="For university study and professional registration." />
          <RadioCard value="general" icon={Briefcase} title="General Training" description="For work, training or moving to an English-speaking country." />
        </RadioCardGroup>
        <Caption>Three columns, with trailing content and a disabled card</Caption>
        <RadioCardGroup label="Study pace" value={pace} onChange={setPace} columns={3}>
          <RadioCard value="gentle" icon={BookOpen} title="Gentle" description="10 minutes a day" trailing={<Badge size="sm">8 weeks</Badge>} />
          <RadioCard value="steady" icon={CalendarDays} title="Steady" description="20 minutes a day" trailing={<Badge size="sm" tone="skill" variant="solid">Popular</Badge>} />
          <RadioCard value="intense" icon={Rocket} title="Intense" description="45 minutes a day" disabled />
        </RadioCardGroup>
      </Specimen>
    </Section>
  );
}
