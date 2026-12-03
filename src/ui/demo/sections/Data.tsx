import { useState } from 'react';
import { BookOpen, ChartColumn, Check, Clock, Flame, Headphones, Lock, Mic, PenLine, Star, Target, Trophy, Zap } from 'lucide-react';
import { Badge, BandBadge, Button, Chip, FilterChips, ProgressBar, ProgressRing, SKILL_META, SKILLS, SkillScope, Stat, type BadgeTone } from '@/ui';
import { Caption, Row, Section, Specimen } from '../parts';

const TONES: BadgeTone[] = ['neutral', 'brand', 'skill', 'good', 'bad', 'warn', 'info', 'gold'];
const BANDS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9];
const RESULT = [
  { label: 'Listening', band: 7.5, overall: false },
  { label: 'Reading', band: 6.5, overall: false },
  { label: 'Writing', band: 5.5, overall: false },
  { label: 'Speaking', band: 8, overall: false },
  { label: 'Overall', band: 7, overall: true },
];

const SKILL_RINGS = [
  { skill: 'listening', value: 82 },
  { skill: 'reading', value: 64 },
  { skill: 'writing', value: 45 },
  { skill: 'speaking', value: 58 },
  { skill: 'vocabulary', value: 91 },
  { skill: 'grammar', value: 73 },
] as const;

type Level = 'all' | 'easy' | 'medium' | 'hard';
type QuestionType = 'tfng' | 'headings' | 'mcq' | 'gaps' | 'matching' | 'summary';

export function DataSection() {
  const [level, setLevel] = useState<Level>('all');
  const [types, setTypes] = useState<QuestionType[]>(['tfng', 'gaps']);
  const [tags, setTags] = useState(['environment', 'technology', 'education']);
  const [xp, setXp] = useState(340);

  return (
    <Section id="data" icon={ChartColumn} title="Badges, chips and progress" blurb="Small pieces that make numbers feel rewarding: labels, filters, bands, bars, rings and stat tiles.">
      <Specimen title="Badge" code='tone · variant="soft | solid | outline" · icon · dot'>
        <Caption>Soft</Caption>
        <Row className="gap-2">
          {TONES.map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
        </Row>
        <Caption>Solid</Caption>
        <Row className="gap-2">
          {TONES.map((tone) => (
            <Badge key={tone} tone={tone} variant="solid">
              {tone}
            </Badge>
          ))}
        </Row>
        <Caption>Outline</Caption>
        <Row className="gap-2">
          {TONES.map((tone) => (
            <Badge key={tone} tone={tone} variant="outline">
              {tone}
            </Badge>
          ))}
        </Row>
        <Caption>Icons, dots and small size</Caption>
        <Row className="gap-2">
          <Badge tone="good" icon={Check}>
            Completed
          </Badge>
          <Badge tone="gold" variant="solid" icon={Star}>
            New best
          </Badge>
          <Badge tone="warn" icon={Clock}>
            20 min
          </Badge>
          <Badge tone="info" dot>
            In progress
          </Badge>
          <Badge tone="neutral" icon={Lock}>
            Locked
          </Badge>
          <Badge tone="brand" size="sm">
            Academic
          </Badge>
          <Badge tone="bad" size="sm" variant="solid">
            3 mistakes
          </Badge>
        </Row>
        <Caption>Skill tone, inside each skill scope</Caption>
        <Row className="gap-2">
          {SKILLS.map((key) => (
            <SkillScope key={key} skill={key} as="span" className="inline-flex">
              <Badge tone="skill" icon={SKILL_META[key].icon}>
                {SKILL_META[key].label}
              </Badge>
            </SkillScope>
          ))}
        </Row>
      </Specimen>

      <Specimen title="BandBadge" code="<BandBadge band={6.5} />">
        <Row className="gap-2">
          {BANDS.map((band) => (
            <BandBadge key={band} band={band} />
          ))}
          <BandBadge band={null} />
        </Row>
        <Caption>Sizes and label</Caption>
        <Row>
          <BandBadge band={6.5} size="sm" />
          <BandBadge band={6.5} size="md" showLabel />
          <BandBadge band={7.5} size="lg" showLabel />
          <BandBadge band={8.5} size="lg" />
        </Row>
        <p className="mt-4 text-sm text-muted">Red below 5, amber for 5 to 5.5, blue for 6 to 6.5, green for 7 to 7.5 and gold from 8. The number is always shown.</p>
        <Caption>In a result list</Caption>
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {RESULT.map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className={row.overall ? 'font-display [word-spacing:0.06em] font-extrabold text-ink' : 'text-[0.9375rem] font-medium text-ink'}>{row.label}</span>
              <BandBadge band={row.band} size={row.overall ? 'md' : 'sm'} showLabel={row.overall} />
            </li>
          ))}
        </ul>
      </Specimen>

      <Specimen title="Chip and FilterChips" code="<FilterChips options value onChange multiple? />" wide>
        <Caption>Single choice</Caption>
        <FilterChips<Level>
          label="Filter by difficulty"
          value={level}
          onChange={setLevel}
          options={[
            { value: 'all', label: 'All levels', count: 48 },
            { value: 'easy', label: 'Easy', count: 14 },
            { value: 'medium', label: 'Medium', count: 22 },
            { value: 'hard', label: 'Hard', count: 12 },
          ]}
        />
        <Caption>Multiple choice (scrolls sideways on phones)</Caption>
        <FilterChips<QuestionType>
          multiple
          label="Filter by question type"
          value={types}
          onChange={setTypes}
          options={[
            { value: 'tfng', label: 'True / False / Not Given' },
            { value: 'headings', label: 'Matching headings' },
            { value: 'mcq', label: 'Multiple choice' },
            { value: 'gaps', label: 'Sentence completion' },
            { value: 'matching', label: 'Matching features' },
            { value: 'summary', label: 'Summary completion', disabled: true },
          ]}
        />
        <Caption>Chips: with icon, removable, static</Caption>
        <Row className="gap-2">
          <Chip icon={Headphones}>Listening</Chip>
          <Chip icon={BookOpen} selected>
            Reading
          </Chip>
          <Chip icon={PenLine} size="sm">
            Writing
          </Chip>
          <Chip icon={Mic} size="sm" selected>
            Speaking
          </Chip>
          {tags.map((tag) => (
            <Chip key={tag} onRemove={() => setTags((list) => list.filter((value) => value !== tag))} removeLabel={`Remove ${tag}`}>
              {tag}
            </Chip>
          ))}
          {tags.length < 3 ? (
            <Button size="sm" variant="ghost" onClick={() => setTags(['environment', 'technology', 'education'])}>
              Restore tags
            </Button>
          ) : null}
        </Row>
      </Specimen>

      <Specimen title="ProgressBar" code="value · max · label · showValue · striped · glow">
        <div className="space-y-5">
          <ProgressBar value={72} label="Reading accuracy" showValue />
          <ProgressBar value={xp} max={500} size="lg" glow label="Level 4: Explorer" showValue={`${xp} / 500 XP`} />
          <ProgressBar value={45} striped label="Mock test in progress" showValue="Section 2 of 4" />
          <div className="grid grid-cols-2 gap-x-5 gap-y-4">
            <ProgressBar value={88} tone="good" size="sm" label="Grammar" showValue />
            <ProgressBar value={54} tone="warn" size="sm" label="Listening" showValue />
            <ProgressBar value={23} tone="bad" size="sm" label="Spelling" showValue />
            <ProgressBar value={96} tone="gold" size="sm" label="Daily goal" showValue />
          </div>
          <Row>
            <Button size="sm" variant="soft" icon={Zap} onClick={() => setXp((value) => (value >= 500 ? 60 : Math.min(500, value + 80)))}>
              Earn 80 XP
            </Button>
            <span className="text-sm text-muted">Fills animate from their last value.</span>
          </Row>
        </div>
      </Specimen>

      <Specimen title="ProgressRing" code="<ProgressRing value>{centre}</ProgressRing>">
        <div className="flex flex-wrap items-center justify-around gap-5">
          <ProgressRing value={68} size={120} label="Daily goal">
            <div>
              <p className="tabular font-display [word-spacing:0.06em] text-3xl font-extrabold leading-none">68%</p>
              <p className="mt-1 text-xs font-semibold text-muted">of today</p>
            </div>
          </ProgressRing>
          <ProgressRing value={27} max={40} size={96} tone="good" label="Reading score">
            <div>
              <p className="tabular font-display [word-spacing:0.06em] text-xl font-extrabold leading-none">27</p>
              <p className="text-xs font-semibold text-muted">of 40</p>
            </div>
          </ProgressRing>
          <ProgressRing value={5} max={7} size={72} tone="gold" label="Streak this week">
            <Flame aria-hidden="true" className="size-6 text-flame" />
          </ProgressRing>
          <ProgressRing value={100} size={56} tone="good" label="Lesson complete">
            <Check aria-hidden="true" className="size-5 text-good-ink" strokeWidth={3.5} />
          </ProgressRing>
        </div>
        <Caption>Tones</Caption>
        <div className="grid grid-cols-3 justify-items-center gap-x-3 gap-y-4 sm:grid-cols-6">
          {(['skill', 'brand', 'good', 'warn', 'bad', 'gold'] as const).map((tone, index) => (
            <div key={tone} className="flex flex-col items-center gap-1">
              <ProgressRing tone={tone} value={35 + index * 11} size={44} thickness={5} label={`${tone} tone`} />
              <span className="font-mono text-xs text-muted">{tone}</span>
            </div>
          ))}
        </div>
        <Caption>One per skill</Caption>
        <div className="grid grid-cols-3 justify-items-center gap-x-3 gap-y-4 sm:grid-cols-6">
          {SKILL_RINGS.map(({ skill, value }) => (
            <div key={skill} className="flex flex-col items-center gap-1">
              <ProgressRing skill={skill} value={value} size={52} thickness={6} label={`${SKILL_META[skill].label} progress`}>
                <span className="tabular font-display [word-spacing:0.06em] text-xs font-extrabold">{value}</span>
              </ProgressRing>
              <span className="text-xs font-medium text-muted">{SKILL_META[skill].label}</span>
            </div>
          ))}
        </div>
      </Specimen>

      <Specimen title="Stat" code="icon · label · value · unit · delta · tone" wide>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Stat icon={Flame} tone="flame" label="Day streak" value={12} delta={3} />
          <Stat icon={Zap} tone="gold" label="XP this week" value="1,240" delta="+18%" />
          <Stat icon={Target} tone="skill" label="Average accuracy" value={74} unit="%" delta={-4} />
          <Stat icon={Clock} tone="info" label="Time studied" value="5h 20" unit="min" hint="Goal: 20 minutes a day" />
        </div>
        <Caption>Row layout, inside your own card</Caption>
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat layout="row" icon={Trophy} tone="gold" label="Best mock band" value="7.0" />
          <Stat layout="row" icon={BookOpen} tone="good" label="Passages finished" value={31} delta={5} />
          <Stat layout="row" icon={Mic} tone="bad" label="Mistakes to review" value={8} delta={-3} deltaTone="good" />
        </div>
      </Specimen>
    </Section>
  );
}
