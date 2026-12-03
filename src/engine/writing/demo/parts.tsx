/** Pieces of the writing engine gallery: section frame, theme toggle, band-sample viewer and self-assessment demo. */
import { useState, type ReactNode } from 'react';
import { Mic, Moon, PenLine, Sun } from 'lucide-react';
import type { BandSample } from '@/content';
import { useProfile } from '@/store';
import { BandBadge, Card, Segmented, Tabs, cx, useMediaQuery } from '@/ui';
import { ModelAnswer } from '../ModelAnswer';
import { PromptCard } from '../PromptCard';
import { SelfAssess, type SelfAssessResult } from '../SelfAssess';
import type { SelfAssessKind } from '../criteria';

export type Theme = 'light' | 'dark';

/**
 * The effective theme, switched through the learner's settings so the shell's ThemeController stays the one place
 * that writes `data-theme` (writing it here directly would leave the app out of step after leaving the gallery).
 */
export function useDemoTheme(): [Theme, (theme: Theme) => void] {
  const setting = useProfile((s) => s.settings.theme);
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const theme: Theme = setting === 'system' ? (prefersDark ? 'dark' : 'light') : setting;
  return [theme, (next) => useProfile.getState().updateSettings({ theme: next })];
}

export function ThemeToggle({ theme, onChange }: { theme: Theme; onChange: (t: Theme) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(theme === 'dark' ? 'light' : 'dark')}
      className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold text-ink shadow-card transition hover:shadow-raised"
    >
      {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
      {theme === 'dark' ? 'Light theme' : 'Dark theme'}
    </button>
  );
}

export function Section({ id, title, note, children, aside }: { id: string; title: string; note: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{title}</h2>
          <p className="mt-1 max-w-2xl text-[0.9375rem] text-muted">{note}</p>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

const COMMENT_LABELS = { task: 'Task', coherence: 'Coherence and Cohesion', lexical: 'Lexical Resource', grammar: 'Grammar' } as const;

/** One band sample: the same question answered at three levels, with annotations and examiner-style comments. */
export function BandSampleViewer({ sample }: { sample: BandSample }) {
  const [index, setIndex] = useState(0);
  const current = sample.samples[index] ?? sample.samples[0];
  if (!current) return null;
  const tabs = sample.samples.map((s, i) => ({ value: String(i), label: `Band ${s.band}` }));
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <div className="space-y-4">
        <PromptCard task={sample.task} prompt={sample.prompt} title={sample.title} />
        <Card padding="lg">
          <h3 className="mb-3 font-display text-base font-extrabold text-ink">What changes between the levels</h3>
          <ul className="space-y-2">
            {sample.takeaways.map((t) => (
              <li key={t} className="flex gap-2.5 text-[0.9375rem] leading-relaxed text-ink">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-skill" />
                {t}
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <div className="min-w-0 space-y-4">
        <Tabs label="Band level" value={String(index)} onChange={(v) => setIndex(Number(v))} tabs={tabs} full />
        <ModelAnswer
          title="Sample answer"
          band={current.band}
          text={current.text}
          highlights={current.annotations.map((a) => ({ phrase: a.quote, why: a.note, tone: a.type, fix: a.fix }))}
          note="Written by us to show this level. Band labels are indicative, not official."
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(COMMENT_LABELS) as (keyof typeof COMMENT_LABELS)[]).map((k) => (
            <Card key={k} padding="sm" tone="soft" className="p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-faint">{COMMENT_LABELS[k]}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink">{current.comments[k]}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Self-assessment for the current writing task, or for speaking. */
export function AssessDemo({ writingKind }: { writingKind: Exclude<SelfAssessKind, 'speaking'> }) {
  const [mode, setMode] = useState<'writing' | 'speaking'>('writing');
  const [result, setResult] = useState<SelfAssessResult | null>(null);
  const kind: SelfAssessKind = mode === 'speaking' ? 'speaking' : writingKind;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="What to mark"
          value={mode}
          onChange={(v) => { setMode(v); setResult(null); }}
          options={[{ value: 'writing', label: 'Writing', icon: PenLine }, { value: 'speaking', label: 'Speaking', icon: Mic }]}
        />
        {result ? (
          <p className={cx('inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-sm font-semibold text-muted shadow-card')}>
            onResult received <BandBadge band={result.band} size="sm" />
          </p>
        ) : null}
      </div>
      <SelfAssess key={kind} kind={kind} onResult={setResult} />
    </div>
  );
}
