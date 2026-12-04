/** Building blocks of WritingFeedback: number tiles, criterion checklists, suggestions, word chips and sentence checks. */
import { useId, useMemo, useState, type ReactNode } from 'react';
import { BookA, CircleCheck, Info, Link2, Puzzle, Target, TriangleExclamationPoint, type LucideIcon } from 'lucide-react';
import { Badge, Button, Card, Chip, cx } from '@/ui';
import { writingCriterionCode, writingCriterionLabel } from './criteria';
import { groupErrorsBySentence, type LanguageError, type SentenceGroup } from './errors';
import type { CheckItem, CheckStatus, Suggestion, WritingAnalysis, WritingCriterion, WritingTaskKind } from './types';

export const CRITERION_ICONS: Record<WritingCriterion, LucideIcon> = { task: Target, coherence: Link2, lexical: BookA, grammar: Puzzle };
export const CRITERIA_ORDER: readonly WritingCriterion[] = ['task', 'coherence', 'lexical', 'grammar'];

const STATUS: Record<CheckStatus, { icon: LucideIcon; className: string; word: string }> = {
  pass: { icon: CircleCheck, className: 'text-good', word: 'Looks good' },
  warn: { icon: TriangleExclamationPoint, className: 'text-warn', word: 'Work on this' },
  info: { icon: Info, className: 'text-info', word: 'Note' },
};

export function StatusIcon({ status, className }: { status: CheckStatus; className?: string }) {
  const meta = STATUS[status];
  const Icon = meta.icon;
  return (
    <span className={cx('inline-flex shrink-0', className)}>
      <Icon aria-hidden="true" className={cx('size-5', meta.className)} strokeWidth={2.25} />
      <span className="sr-only">{meta.word}:</span>
    </span>
  );
}

/* ------------------------------------------------------------------ number tiles */

export function NumberTile({ label, value, unit, hint, tone = 'neutral' }: { label: string; value: ReactNode; unit?: string; hint?: ReactNode; tone?: 'neutral' | 'good' | 'warn' }) {
  return (
    <div
      className={cx(
        'min-w-0 rounded-2xl border px-3.5 py-3',
        tone === 'good' ? 'border-good/30 bg-good-soft' : tone === 'warn' ? 'border-warn/40 bg-warn-soft' : 'border-line bg-surface-2',
      )}
    >
      <p className="tabular flex items-baseline gap-1 font-display text-[1.375rem] font-extrabold leading-none tracking-tight text-ink">
        {value}
        {unit ? <span className={cx('text-xs font-bold text-muted', unit.startsWith('%') && '-ml-0.5')}>{unit}</span> : null}
      </p>
      <p className="mt-1.5 text-[0.8125rem] font-semibold leading-snug text-muted">{label}</p>
      {hint ? <p className="mt-0.5 truncate text-xs text-faint">{hint}</p> : null}
    </div>
  );
}

export function KeyNumbers({ a }: { a: WritingAnalysis }) {
  const variety = Math.round(a.lexical.mattr * 100);
  const lengthTone = a.length.status === 'good' || a.length.status === 'near' ? 'good' : a.length.status === 'long' ? 'neutral' : 'warn';
  return (
    <div className="@container">
      <div className="grid grid-cols-2 gap-2.5 @lg:grid-cols-3 @4xl:grid-cols-6">
      <NumberTile label="Words" value={a.words} unit={`/ ${a.minWords}`} tone={lengthTone} hint={a.length.missing ? `${a.length.missing} to go` : 'Minimum reached'} />
      <NumberTile label="Paragraphs" value={a.paragraphs} hint={a.task === 'letter' ? 'Between greeting and sign-off' : undefined} />
      <NumberTile label="Sentences" value={a.sentences} hint={`About ${Math.round(a.avgSentenceLength)} words each`} />
      <NumberTile label="Word variety" value={a.words >= 80 ? variety : '–'} unit={a.words >= 80 ? '%' : undefined} hint={a.words >= 80 ? { good: 'A healthy range', fair: 'Some repetition', low: 'Many repeats' }[a.lexical.level] : 'Needs more text'} />
      <NumberTile label="Linking words" value={a.linkers.total} hint={`${a.linkers.distinct} different`} tone={a.linkers.overused.length || a.linkers.stacking ? 'warn' : 'neutral'} />
      <NumberTile label="Complex sentences" value={Math.round(a.style.complexShare * 100)} unit="%" hint="An estimate" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ checklists */

export function CriterionChecklist({ criterion, task, items }: { criterion: WritingCriterion; task: WritingTaskKind; items: readonly CheckItem[] }) {
  const Icon = CRITERION_ICONS[criterion];
  const passed = items.filter((i) => i.status === 'pass').length;
  const toWork = items.filter((i) => i.status === 'warn').length;
  return (
    <Card as="section" padding="none" className="overflow-hidden" aria-label={writingCriterionLabel(criterion, task)}>
      <header className="flex items-center gap-3 border-b border-line/80 px-5 py-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-skill-soft text-skill-ink">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-faint">{writingCriterionCode(criterion, task)}</p>
          <h3 className="font-display text-base font-extrabold leading-snug text-ink">{writingCriterionLabel(criterion, task)}</h3>
        </div>
        {toWork ? (
          <Badge tone="warn" size="sm" className="shrink-0">{toWork} to work on</Badge>
        ) : (
          <Badge tone="good" size="sm" className="shrink-0">{passed} of {items.length} good</Badge>
        )}
      </header>
      <ul className="divide-y divide-line/70">
        {items.map((item) => (
          <li key={item.id} className="flex gap-3 px-5 py-3.5">
            <StatusIcon status={item.status} className="mt-0.5" />
            <div className="min-w-0">
              <p className="text-[0.9375rem] font-semibold leading-snug text-ink">{item.label}</p>
              <p className="mt-0.5 text-sm leading-relaxed text-muted">{item.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------------------ suggestions */

const PRIORITY: Record<Suggestion['priority'], { label: string; className: string }> = {
  1: { label: 'Fix first', className: 'bg-skill text-white' },
  2: { label: 'Worth doing', className: 'bg-skill-soft text-skill-ink ring-1 ring-skill/30' },
  3: { label: 'Polish', className: 'bg-surface-3 text-muted' },
};

export function SuggestionList({ items, task }: { items: readonly Suggestion[]; task: WritingTaskKind }) {
  return (
    <ol className="space-y-3">
      {items.map((s, i) => (
        <li key={s.id} className="flex gap-3.5 rounded-2xl border border-line bg-surface-2/60 p-4">
          <span className={cx('tabular grid size-8 shrink-0 place-items-center rounded-full font-display text-sm font-extrabold', PRIORITY[s.priority].className)} aria-hidden="true">
            {i + 1}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="font-display text-[0.9875rem] font-extrabold leading-snug text-ink">{s.title}</p>
              <Badge size="sm" tone="neutral" title={writingCriterionLabel(s.criterion, task)}>{writingCriterionCode(s.criterion, task)}</Badge>
              <span className="sr-only">Priority: {PRIORITY[s.priority].label}.</span>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-muted">{s.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ chips */

export function ChipGroup({ title, children, note }: { title: string; children: ReactNode; note?: string }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-faint">
        {title}
        {note ? <span className="ml-1.5 font-semibold normal-case tracking-normal">{note}</span> : null}
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export const WARN_CHIP = 'border-warn/50 bg-warn-soft text-warn-ink';
export const BAD_CHIP = 'border-bad/40 bg-bad-soft text-bad-ink';

export function WordChips({ a }: { a: WritingAnalysis }) {
  const overused = new Set(a.linkers.overused.map((o) => o.phrase));
  const flagged = [
    ...a.cliches.map((c) => ({ key: `c-${c.phrase}`, text: `"${c.phrase}"`, count: c.count })),
    ...a.misspellings.map((m) => ({ key: `m-${m.wrong}`, text: `${m.wrong} → ${m.right}`, count: m.count })),
    ...a.wordForms.map((m) => ({ key: `w-${m.wrong}`, text: `${m.wrong} → ${m.right}`, count: m.count })),
    ...a.informal.filter((f) => f.hurts && f.kind !== 'question' && f.kind !== 'exclamation').flatMap((f) => f.examples.slice(0, 3).map((e) => ({ key: `i-${f.kind}-${e}`, text: e, count: undefined }))),
  ];
  const style = [
    { key: 'hedges', text: 'Hedging (may, tend to ...)', count: a.style.hedgeCount, title: a.style.hedges.map((h) => h.phrase).join(', ') },
    { key: 'passive', text: 'Passive verbs (estimate)', count: a.style.passiveEstimate },
    ...(a.task === 'task1'
      ? [{ key: 'figures', text: 'Figures quoted', count: a.style.figures }, { key: 'comparisons', text: 'Comparisons', count: a.style.comparisons }]
      : [{ key: 'examples', text: 'Example signals', count: a.style.examples }]),
    ...(a.task === 'task2' && a.style.generalisations ? [{ key: 'general', text: 'Sweeping words (always, everyone ...)', count: a.style.generalisations, warn: true }] : []),
  ];
  return (
    <div className="space-y-5">
      <ChipGroup title="Style signals">
        {style.map((s) => (
          <Chip key={s.key} size="sm" count={s.count} title={'title' in s ? s.title : undefined} className={'warn' in s && s.warn ? WARN_CHIP : undefined}>
            {s.text}
          </Chip>
        ))}
      </ChipGroup>
      {a.linkers.byFunction.length ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {a.linkers.byFunction.map((g) => (
            <ChipGroup key={g.fn} title={g.label}>
              {g.items.map((it) => (
                <Chip key={it.phrase} size="sm" count={it.count} className={overused.has(it.phrase) ? WARN_CHIP : undefined}>
                  {it.phrase}
                </Chip>
              ))}
            </ChipGroup>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">No linking words yet.</p>
      )}
      {a.lexical.repeated.length ? (
        <ChipGroup title="Most repeated words" note="(key topic words can repeat)">
          {a.lexical.repeated.map((w) => (
            <Chip key={w.phrase} size="sm" count={w.count}>{w.phrase}</Chip>
          ))}
        </ChipGroup>
      ) : null}
      {flagged.length ? (
        <ChipGroup title="Worth a second look">
          {flagged.map((f) => (
            <Chip key={f.key} size="sm" count={f.count && f.count > 1 ? f.count : undefined} className={BAD_CHIP}>{f.text}</Chip>
          ))}
        </ChipGroup>
      ) : null}
    </div>
  );
}

export function Legend({ items }: { items: { status: CheckStatus; text: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((it) => (
        <li key={it.status} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted">
          <StatusIcon status={it.status} className="[&>svg]:size-4" />
          {it.text}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ sentences to check */

export interface SentenceChecksProps {
  /** From `findLanguageErrors` (or `analysis.languageErrors`). */
  errors: readonly LanguageError[];
  /** Wording: a written answer, or a phone transcript of a spoken one. */
  mode?: 'writing' | 'speech';
  /** Sentences shown before "Show all". */
  limit?: number;
  className?: string;
}

const EMPTY_LINE = {
  writing: 'No common slips found. This check only knows common mistakes, so read your answer through too.',
  speech: 'No common slips found. This check only knows common mistakes, so listen back to your answer too.',
} as const;

/** One sentence with each slip marked in place. */
function MarkedSentence({ group }: { group: SentenceGroup }) {
  const parts: ReactNode[] = [];
  let at = group.start;
  group.errors.forEach((e, i) => {
    if (e.start > at) parts.push(group.text.slice(at - group.start, e.start - group.start));
    parts.push(
      <mark key={`${e.id}-${e.start}`} className="rounded-md bg-bad-soft px-0.5 text-bad-ink underline decoration-bad/60 decoration-wavy decoration-1 underline-offset-4">
        <span className="sr-only">Check {group.errors.length > 1 ? `slip ${i + 1}` : 'this'}: </span>
        {group.text.slice(e.start - group.start, e.end - group.start)}
      </mark>,
    );
    at = e.end;
  });
  if (at < group.end) parts.push(group.text.slice(at - group.start));
  return (
    <p className="text-[0.9875rem] leading-relaxed text-ink">
      {group.clippedStart ? <span aria-hidden="true">… </span> : null}
      {parts}
      {group.clippedEnd ? <span aria-hidden="true"> …</span> : null}
    </p>
  );
}

/**
 * "Sentences to check": each sentence with a common slip, the slip marked, the suggested wording and a one-line
 * reason. Up to `limit` sentences, then "Show all". With no slips, one quiet line that never claims the text is
 * free of errors.
 */
export function SentenceChecks({ errors, mode = 'writing', limit = 8, className }: SentenceChecksProps) {
  const groups = useMemo(() => groupErrorsBySentence(errors), [errors]);
  const [all, setAll] = useState(false);
  const listId = useId();
  if (!groups.length) return <p className={cx('text-sm leading-relaxed text-muted', className)}>{EMPTY_LINE[mode]}</p>;
  const shown = all ? groups : groups.slice(0, limit);
  const hidden = groups.length - limit;
  return (
    <div className={cx('space-y-3', className)}>
      <ol id={listId} className="space-y-3" aria-label={mode === 'speech' ? 'Things to say differently' : 'Sentences to check'}>
        {shown.map((g) => (
          <li key={`${g.start}-${g.end}`} className={cx('rounded-2xl border border-line p-4', mode === 'speech' ? 'bg-surface' : 'bg-surface-2/60')}>
            <MarkedSentence group={g} />
            <ul className="mt-3 space-y-2.5 border-t border-line pt-3">
              {g.errors.map((e) => (
                <li key={`${e.id}-${e.start}`} className="text-sm leading-relaxed">
                  <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="sr-only">{mode === 'speech' ? 'You said' : 'You wrote'}:</span>
                    <del className="rounded-md bg-bad-soft px-1.5 py-0.5 font-semibold text-bad-ink decoration-bad/70">{e.found}</del>
                    <span aria-hidden="true" className="text-faint">→</span>
                    {e.fix ? (
                      <>
                        <span className="sr-only">{mode === 'speech' ? 'Try saying' : 'Try'}:</span>
                        <ins className="rounded-md bg-good-soft px-1.5 py-0.5 font-semibold text-good-ink no-underline">{e.fix}</ins>
                      </>
                    ) : (
                      <span className="rounded-md bg-good-soft px-1.5 py-0.5 font-semibold text-good-ink">leave out</span>
                    )}
                  </p>
                  <p className="mt-1 text-muted">{e.reason}</p>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {hidden > 0 ? (
        <Button variant="ghost" size="sm" aria-expanded={all} aria-controls={listId} onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show all ${groups.length}`}
        </Button>
      ) : null}
    </div>
  );
}
