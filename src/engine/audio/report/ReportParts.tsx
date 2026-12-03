/**
 * The tiles of SpeechReport. Pure views over the numbers from `analyseSpeech`, `scoreTimings` and the recorder's
 * activity stats. Every judgement is said in words (and an icon) next to its colour.
 */
import type { ReactNode } from 'react';
import { CircleCheck, Hourglass, Lightbulb, TimerOff } from 'lucide-react';
import { Badge, ProgressRing, cx, formatClock } from '@/ui';
import type { ActivityStats, LinkerUse, SpeechAnalysis, TimingScore, TranscriptSegment } from '@/lib/speech';

/* ------------------------------------------------------------------ frame */

export function Tile({ title, icon, aside, children, className }: { title: string; icon?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('flex min-w-0 flex-col rounded-2xl bg-surface-2 p-4 sm:p-5', className)}>
      <header className="mb-3 flex items-center justify-between gap-2">
        <h4 className="flex min-w-0 items-center gap-2 font-display text-[0.9375rem] font-bold text-ink">
          {icon ? <span className="inline-flex text-skill [&>svg]:size-4.5">{icon}</span> : null}
          <span className="truncate">{title}</span>
        </h4>
        {aside}
      </header>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ time */

const VERDICT_TONE = { 'too short': 'warn', 'a bit short': 'info', 'on target': 'good', 'too long': 'warn' } as const;
const VERDICT_ICON = { 'too short': Hourglass, 'a bit short': Hourglass, 'on target': CircleCheck, 'too long': TimerOff } as const;

export function TimeBar({ seconds, timing }: { seconds: number; timing: TimingScore | null }) {
  const scale = timing ? timing.target.max * 1.25 : Math.max(60, seconds * 1.25);
  const pct = (v: number) => `${Math.min(100, Math.max(0, (v / scale) * 100))}%`;
  return (
    <div className="relative mt-1 h-3 w-full rounded-full bg-surface-3" aria-hidden="true">
      {timing ? (
        <span
          className="absolute inset-y-0 rounded-full bg-[color-mix(in_oklab,var(--good)_35%,transparent)]"
          style={{ left: pct(timing.target.min), width: `calc(${pct(timing.target.max)} - ${pct(timing.target.min)})` }}
        />
      ) : null}
      <span className="absolute inset-y-0 left-0 rounded-full bg-linear-to-r from-skill-from to-skill-to" style={{ width: pct(seconds) }} />
      <span className="absolute top-1/2 size-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-ink shadow-card" style={{ left: pct(seconds) }} />
    </div>
  );
}

export function TimeTile({ seconds, timing }: { seconds: number; timing: TimingScore | null }) {
  const Icon = timing ? VERDICT_ICON[timing.verdict] : null;
  return (
    <Tile
      title="Speaking time"
      aside={
        timing && Icon ? (
          <Badge tone={VERDICT_TONE[timing.verdict]} icon={Icon} size="sm">
            {timing.verdict === 'on target' ? 'On target' : timing.verdict.charAt(0).toUpperCase() + timing.verdict.slice(1)}
          </Badge>
        ) : null
      }
    >
      <p className="tabular font-display text-4xl font-extrabold tracking-tight text-ink">{formatClock(seconds)}</p>
      <TimeBar seconds={seconds} timing={timing} />
      {timing ? (
        <p className="tabular mt-1.5 flex justify-between text-xs text-faint">
          <span>0:00</span>
          <span>
            target {formatClock(timing.target.min)} to {formatClock(timing.target.max)}
          </span>
        </p>
      ) : null}
      <p className="mt-3 text-sm leading-relaxed text-muted">{timing ? timing.message : `You spoke for ${formatClock(seconds)}.`}</p>
    </Tile>
  );
}

/* ------------------------------------------------------------------ vocabulary variety */

export function VarietyTile({ analysis }: { analysis: SpeechAnalysis }) {
  const pct = Math.round(analysis.lexicalDiversity * 100);
  return (
    <Tile title="Vocabulary variety">
      <div className="flex items-center gap-4">
        <ProgressRing value={pct} size={88} thickness={9} label="Vocabulary variety">
          <span className="tabular font-display text-xl font-extrabold text-ink">{pct}%</span>
        </ProgressRing>
        <div className="min-w-0 text-sm leading-relaxed text-muted">
          <p>
            <strong className="tabular font-bold text-ink">{analysis.uniqueWords}</strong> different words out of{' '}
            <strong className="tabular font-bold text-ink">{analysis.words}</strong>.
          </p>
          <p className="mt-1 text-xs text-faint">Compare with your own earlier answers: higher means more varied words.</p>
        </div>
      </div>
    </Tile>
  );
}

/* ------------------------------------------------------------------ fillers */

export function FillerTile({ analysis }: { analysis: SpeechAnalysis }) {
  const rate = analysis.fillerRate;
  const tone = rate <= 3 ? 'good' : rate <= 6 ? 'warn' : 'bad';
  return (
    <Tile
      title="Fillers"
      aside={
        <Badge size="sm" tone={tone}>
          {rate <= 3 ? 'Natural' : rate <= 6 ? 'Noticeable' : 'Frequent'}
        </Badge>
      }
    >
      <p className="flex items-baseline gap-2">
        <span className="tabular font-display text-3xl font-extrabold text-ink">{analysis.fillerCount}</span>
        <span className="text-sm text-muted">
          {analysis.fillerCount === 1 ? 'filler' : 'fillers'}, {rate.toFixed(1)} per 100 words
        </span>
      </p>
      <div className="relative mt-3 h-2 rounded-full bg-surface-3" aria-hidden="true">
        <span className="absolute inset-y-0 left-0 rounded-full bg-[color-mix(in_oklab,var(--good)_35%,transparent)]" style={{ width: '30%' }} />
        <span className={cx('absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface', tone === 'good' ? 'bg-good' : tone === 'warn' ? 'bg-warn' : 'bg-bad')} style={{ left: `${Math.min(100, (rate / 10) * 100)}%` }} />
      </div>
      <p className="tabular mt-1 flex justify-between text-xs text-faint">
        <span>0</span>
        <span>natural up to 3</span>
        <span>10+</span>
      </p>
      {analysis.fillers.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Fillers you used">
          {analysis.fillers.map((f) => (
            <li key={f.word} className="tabular rounded-full bg-warn-soft px-2.5 py-1 text-[0.8125rem] font-semibold text-warn-ink">
              {f.word} ×{f.count}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-good-ink">No fillers spotted. Smooth.</p>
      )}
      <p className="mt-3 text-xs text-faint">Fluent speakers use about 2 to 3 per 100 words. A few are natural.</p>
    </Tile>
  );
}

/* ------------------------------------------------------------------ linkers */

/** The analyser lowercases phrases: give "I" back its capital ("i think" -> "I think"). */
export function speakable(phrase: string): string {
  return phrase.replace(/\bi\b/g, 'I');
}

export function LinkerTile({ linkers, variety }: { linkers: readonly LinkerUse[]; variety: number }) {
  return (
    <Tile
      title="Linking words"
      aside={
        <Badge size="sm" tone={variety >= 4 ? 'good' : 'info'}>
          {variety} different
        </Badge>
      }
    >
      <ul className="flex flex-col gap-2">
        {linkers.map((group) => (
          <li key={group.group} className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-2 text-sm max-sm:grid-cols-1 max-sm:gap-1">
            <span className={cx('pt-1 font-semibold', group.used.length > 0 ? 'text-ink' : 'text-muted')}>{group.label}</span>
            <span className="flex flex-wrap gap-1.5">
              {group.used.length > 0
                ? group.used.map((u) => (
                    <span key={u.phrase} className="tabular rounded-full bg-good-soft px-2.5 py-1 text-[0.8125rem] font-semibold text-good-ink">
                      {speakable(u.phrase)}
                      {u.count > 1 ? ` ×${u.count}` : ''}
                    </span>
                  ))
                : group.suggestions.slice(0, 2).map((s) => (
                    <span key={s} className="rounded-full border border-dashed border-line-strong px-2.5 py-0.5 text-[0.8125rem] text-muted">
                      <span className="text-faint">try </span>
                      {speakable(s)}
                    </span>
                  ))}
            </span>
          </li>
        ))}
      </ul>
    </Tile>
  );
}

/* ------------------------------------------------------------------ the transcript, marked */

const MARK: Record<TranscriptSegment['kind'], string> = {
  text: '',
  filler: 'rounded bg-warn-soft px-0.5 text-warn-ink underline decoration-wavy decoration-1 underline-offset-4',
  linker: 'rounded bg-good-soft px-0.5 font-semibold text-good-ink',
  repeat: 'rounded bg-info-soft px-0.5 text-info-ink underline decoration-dotted decoration-2 underline-offset-4',
};
const MARK_NAME: Record<Exclude<TranscriptSegment['kind'], 'text'>, string> = { filler: 'Filler', linker: 'Linking word', repeat: 'Repeated' };

export function MarkedTranscript({ segments }: { segments: readonly TranscriptSegment[] }) {
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-2 text-xs" aria-label="Key">
        {(Object.keys(MARK_NAME) as (keyof typeof MARK_NAME)[]).map((kind) => (
          <li key={kind} className={cx('px-1.5 py-0.5', MARK[kind])}>
            {MARK_NAME[kind]}
          </li>
        ))}
      </ul>
      <p className="text-[0.975rem] leading-loose text-ink">
        {segments.map((s, i) =>
          s.kind === 'text' ? (
            <span key={i}>{s.text}</span>
          ) : (
            <span key={i} data-kind={s.kind} title={MARK_NAME[s.kind]} className={cx(MARK[s.kind], 'box-decoration-clone')}>
              {s.text}
            </span>
          ),
        )}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ pauses from the audio alone */

const ACTIVITY_COPY: Record<ActivityStats['verdict'], string> = {
  flowing: 'Flowing: you kept talking with short pauses.',
  hesitant: 'A little hesitant: some longer pauses.',
  'very hesitant': 'Hesitant: long silences. Practise linking phrases to fill thinking time.',
  'no speech': 'We could not hear any speech. Check your microphone.',
};

export function ActivityTile({ activity }: { activity: ActivityStats }) {
  const share = Math.round(activity.phonationRatio * 100);
  const items = [
    { label: 'Time with voice', value: `${share}%` },
    { label: 'Pauses a minute', value: activity.pausesPerMinute.toFixed(0) },
    { label: 'Longest pause', value: `${activity.longestPause.toFixed(1)} s` },
  ];
  return (
    <Tile title="Pauses" aside={<Badge size="sm" tone={activity.verdict === 'flowing' ? 'good' : activity.verdict === 'hesitant' ? 'info' : 'warn'}>{activity.verdict === 'no speech' ? 'No speech' : activity.verdict.charAt(0).toUpperCase() + activity.verdict.slice(1)}</Badge>}>
      <dl className="grid grid-cols-3 gap-2">
        {items.map((item) => (
          <div key={item.label} className="rounded-xl bg-surface px-3 py-2.5">
            <dt className="text-xs text-muted">{item.label}</dt>
            <dd className="tabular mt-0.5 font-display text-xl font-extrabold text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">{ACTIVITY_COPY[activity.verdict]}</p>
    </Tile>
  );
}

/* ------------------------------------------------------------------ tips */

export function TipList({ tips }: { tips: readonly string[] }) {
  if (tips.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2.5">
      {tips.map((tip) => (
        <li key={tip} className="flex items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[0.9375rem] leading-relaxed text-ink">
          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-gold/20 text-warn-ink">
            <Lightbulb aria-hidden="true" className="size-3.5" />
          </span>
          {tip}
        </li>
      ))}
    </ul>
  );
}
