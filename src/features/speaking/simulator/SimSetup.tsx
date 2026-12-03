/**
 * Before the simulator: what to expect, a microphone check, and three choices (record or practise aloud, the
 * opening topic, the Part 2 card). One big "Start the test" button. Speech and the microphone are optional.
 */
import { CircleCheck, Clock3, Mic, MicOff, Play, TriangleAlert } from 'lucide-react';
import { manifest } from '@/content';
import { Badge, Button, Card, Segmented, Select, Switch } from '@/ui';
import { ExaminerTile } from '../components/ExaminerTile';
import { VoiceSwitch } from '../components/ScreenStates';
import type { AnswerMode } from '../hooks/useAnswerRecorder';
import type { Examiner } from '../hooks/useExaminer';
import { useMicCheck } from '../hooks/useMicCheck';
import { groupCueCards } from '../logic/topics';
import type { FirstFrame } from '../logic/interview';
import '../speaking.css';

export interface SimOptions {
  mode: AnswerMode;
  first: FirstFrame;
  /** '' = surprise me. */
  cueId: string;
  captions: boolean;
}

export interface SimSetupProps {
  options: SimOptions;
  onChange: (patch: Partial<SimOptions>) => void;
  onStart: () => void;
  starting: boolean;
  examiner: Examiner;
}

const PARTS = [
  { n: 1, title: 'Introduction and interview', body: 'Questions about you and three everyday topics.', time: '4-5 min' },
  { n: 2, title: 'Long turn', body: 'A task card, one minute to prepare, then up to two minutes to talk.', time: '3-4 min' },
  { n: 3, title: 'Discussion', body: 'Deeper questions linked to your Part 2 topic.', time: '4-5 min' },
] as const;

export function SimSetup({ options, onChange, onStart, starting, examiner }: SimSetupProps) {
  const mic = useMicCheck();
  const groups = groupCueCards(manifest.cueCards);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-6">
      <div className="flex flex-col gap-5">
        <ExaminerTile state="idle" />
        <Card className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-ink">
            <Clock3 aria-hidden="true" className="size-5 text-skill" /> What happens, about 12 minutes
          </h2>
          <ol className="flex flex-col gap-2.5">
            {PARTS.map((p) => (
              <li key={p.n} className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-skill-soft font-display text-sm font-extrabold text-skill-ink">{p.n}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-display font-bold text-ink">
                    {p.title} <Badge size="sm" tone="neutral">{p.time}</Badge>
                  </span>
                  <span className="text-[0.9375rem] text-muted">{p.body}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted">Like the real test, there is no going back and the examiner moves on when time is up. Your answers stay on this device, and you can play them all back at the end.</p>
        </Card>
      </div>

      <Card className="flex flex-col gap-5 lg:sticky lg:top-6 lg:self-start">
        <div className="flex flex-col gap-2">
          <p className="font-display text-base font-extrabold text-ink">How will you answer?</p>
          <Segmented<AnswerMode>
            full
            label="How will you answer?"
            value={options.mode}
            onChange={(mode) => onChange({ mode })}
            options={[
              { value: 'record', label: 'Record me', icon: Mic },
              { value: 'practise', label: 'Practise aloud', icon: MicOff },
            ]}
          />
          {options.mode === 'record' ? (
            <div className="flex flex-col gap-2 rounded-2xl bg-surface-2 p-3">
              <div className="flex items-center gap-3">
                <Button size="sm" variant="soft" icon={Mic} loading={mic.status === 'checking'} onClick={() => void mic.check()}>
                  Test my microphone
                </Button>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
                  <div ref={mic.meterRef} className="c9-sp-meter h-full rounded-full bg-skill" />
                </div>
              </div>
              {mic.status === 'ok' ? (
                <p className="flex items-center gap-1.5 text-sm font-semibold text-good-ink">
                  <CircleCheck aria-hidden="true" className="size-4" /> {mic.heard ? 'We can hear you. Ready!' : 'Microphone on. Say something to see the bar move.'}
                </p>
              ) : mic.status === 'problem' ? (
                <p className="flex items-start gap-1.5 text-sm text-warn-ink">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span>{mic.message} You can still take the test: your answers will be timed instead.</span>
                </p>
              ) : (
                <p className="text-sm text-muted">Optional. If recording does not work, the test carries on and times your answers.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">No microphone needed. Speak your answers out loud and the clock times you.</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <p className="font-display text-base font-extrabold text-ink">Your examiner</p>
          <div className="flex flex-wrap items-center gap-3">
            <VoiceSwitch examiner={examiner} />
          </div>
          <Switch checked={options.captions} onChange={(captions) => onChange({ captions })} label="Show the questions as text" description="Turn off for a harder, more realistic test." size="sm" />
        </div>

        <Select<FirstFrame>
          label="Opening topic"
          value={options.first}
          onValueChange={(first) => onChange({ first })}
          options={[
            { value: 'any', label: 'Surprise me' },
            { value: 'work', label: 'I work' },
            { value: 'study', label: 'I study' },
            { value: 'home', label: 'My home or hometown' },
          ]}
        />

        {manifest.cueCards.length > 0 ? (
          <Select<string> label="Part 2 card" value={options.cueId} onValueChange={(cueId) => onChange({ cueId })}>
            <option value="">Surprise me</option>
            {groups.map((g) => (
              <optgroup key={g.category} label={g.label}>
                {g.items.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        ) : (
          <p className="text-sm text-muted">No cue cards yet, so this test is Part 1 only.</p>
        )}

        <Button variant="primary" size="lg" full icon={Play} loading={starting} onClick={onStart}>
          Start the test
        </Button>
      </Card>
    </div>
  );
}
