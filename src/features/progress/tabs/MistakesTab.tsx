/**
 * Mistakes: the log grouped by skill and tag, each with the prompt, the learner's answer, the right answer and
 * why. "Got it" marks one resolved (with undo), "Practise again" reopens the source, "Clear resolved" tidies up.
 * Each question type with open mistakes has "Drill this type", and the trickiest types open the same drill.
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Eraser, RotateCcw, Target, X } from 'lucide-react';
import { EmptyArt } from '@/graphics/art';
import { formatRelative } from '@/lib/dates';
import { play } from '@/lib/sound';
import { mistakeSummary, routeFor, useProgress, type MistakeEntry } from '@/store';
import { Button, Card, EmptyState, FilterChips, Segmented, SkillScope, toast, useConfirm, useReducedMotion } from '@/ui';
import { formatCount, kindLabel, kindSkill } from '../logic/format';
import { kindCounts, parseKind, type KindFilter } from '../logic/history';
import { filterMistakes, groupMistakes, parseView, reopened, withoutResolved, type MistakeView } from '../logic/mistakes';
import { DrillTargetList } from '../drill/DrillLinks';
import { drillPath, drillTargets } from '../drill/logic';
import { KindIcon, Panel } from '../parts';

const PAGE = 30;

export function MistakesTab() {
  const mistakes = useProgress((s) => s.mistakes);
  const [params, setParams] = useSearchParams();
  const view = parseView(params.get('view'));
  const kind = parseKind(params.get('skill'));
  const [limit, setLimit] = useState(PAGE);
  // Back and forward can change the view or filter without a click: start from the first page again when they do.
  const filterKey = `${view}|${kind}`;
  const [limitFor, setLimitFor] = useState(filterKey);
  if (limitFor !== filterKey) {
    setLimitFor(filterKey);
    setLimit(PAGE);
  }
  const confirm = useConfirm();

  const summary = useMemo(() => mistakeSummary(mistakes), [mistakes]);
  const targets = useMemo(() => drillTargets(mistakes), [mistakes]);
  const openByType = useMemo(() => new Map(targets.map((t) => [`${t.kind}|${t.tag}`, t.open])), [targets]);
  const viewList = useMemo(() => filterMistakes(mistakes, view, 'all'), [mistakes, view]);
  const counts = useMemo(() => kindCounts(viewList), [viewList]);
  const list = useMemo(() => filterMistakes(mistakes, view, kind), [mistakes, view, kind]);
  const groups = useMemo(() => groupMistakes(list.slice(0, limit)), [list, limit]);
  // Counts per type over the whole filtered list, not only the page shown so far.
  const typeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of list) {
      const id = `${m.kind}|${m.tag?.trim() ?? ''}`;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }, [list]);

  const setParam = (key: string, value: string | null) => {
    const p = new URLSearchParams(params);
    if (value === null) p.delete(key);
    else p.set(key, value);
    setParams(p, { preventScrollReset: true, replace: true });
    setLimit(PAGE);
  };

  const clearResolved = async () => {
    const ok = await confirm({
      title: 'Clear resolved mistakes?',
      message: `${summary.resolved === 1 ? 'One resolved mistake' : `${formatCount(summary.resolved)} resolved mistakes`} will leave the log. Open ones stay.`,
      confirmLabel: 'Clear them',
      tone: 'danger',
    });
    if (!ok) return;
    useProgress.setState((s) => ({ mistakes: withoutResolved(s.mistakes) }));
    toast.success('Resolved mistakes cleared');
  };

  if (mistakes.length === 0) {
    return (
      <EmptyState
        art={<EmptyArt kind="mistakes-clear" size={200} animated />}
        title="No mistakes yet, nice!"
        body="When you get a question wrong, it lands here with the right answer and why, so you can learn from it later."
        action={<Button to="/path" size="lg">Start practising</Button>}
      />
    );
  }

  const options: { value: KindFilter; label: string; count?: number }[] = [
    { value: 'all', label: 'All skills', count: viewList.length },
    ...counts.map((c) => ({ value: c.kind as KindFilter, label: kindLabel(c.kind), count: c.count })),
  ];
  // A `?skill=` from a link may name a skill with nothing in this view: keep its chip so it can be switched off.
  if (kind !== 'all' && !counts.some((c) => c.kind === kind)) options.push({ value: kind, label: kindLabel(kind), count: 0 });
  const caughtUp = view === 'open' && viewList.length === 0;

  return (
    <div className="grid gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented<MistakeView>
            label="Which mistakes"
            value={view}
            onChange={(v) => setParam('view', v === 'open' ? null : v)}
            options={[
              { value: 'open', label: `To review (${formatCount(summary.open)})` },
              { value: 'resolved', label: `Resolved (${formatCount(summary.resolved)})` },
              { value: 'all', label: 'All' },
            ]}
          />
          {summary.resolved > 0 ? (
            <Button variant="ghost" size="sm" icon={Eraser} onClick={() => void clearResolved()}>Clear resolved</Button>
          ) : null}
        </div>
        {counts.length > 1 || kind !== 'all' ? <FilterChips label="Filter by skill" options={options} value={kind} onChange={(v) => setParam('skill', v === 'all' ? null : v)} bleed size="sm" /> : null}

        {list.length === 0 ? (
          <EmptyState
            art={<EmptyArt kind={caughtUp ? 'all-done' : 'no-results'} size={180} animated />}
            title={caughtUp ? 'All caught up!' : 'Nothing here'}
            body={caughtUp ? 'You have reviewed every mistake. New ones will appear after your next set.' : kind !== 'all' ? `No ${kindLabel(kind).toLowerCase()} mistakes in this view.` : 'No mistakes match this view.'}
            action={
              caughtUp ? <Button to="/path">Keep practising</Button>
                : kind !== 'all' ? <Button variant="soft" onClick={() => setParam('skill', null)}>Show all skills</Button>
                  : <Button variant="soft" onClick={() => setParam('view', null)}>Show mistakes to review</Button>
            }
            compact
          />
        ) : (
          groups.map((g) => (
            <SkillScope key={g.kind} skill={kindSkill(g.kind)} as="section" aria-labelledby={`mk-${g.kind}`} className="flex flex-col gap-3">
              <div className="flex items-center gap-3 pt-2">
                <KindIcon kind={g.kind} size="sm" />
                <h2 id={`mk-${g.kind}`} className="font-display text-lg font-extrabold tracking-tight text-ink">{kindLabel(g.kind)}</h2>
                <span className="tabular rounded-full bg-skill-soft px-2.5 py-0.5 text-sm font-bold text-skill-ink">{g.count}</span>
              </div>
              {g.tags.map((t) => {
                const open = t.tag ? (openByType.get(`${g.kind}|${t.tag}`) ?? 0) : 0;
                return (
                  <div key={t.tag || 'other'} className="flex flex-col gap-2.5">
                    <div className="flex min-h-9 items-center justify-between gap-2 px-1">
                      <h3 className="min-w-0 text-sm font-bold uppercase tracking-wide text-muted">{t.label} <span className="tabular font-semibold">· {typeCounts.get(`${g.kind}|${t.tag}`) ?? t.items.length}</span></h3>
                      {open > 0 ? (
                        <Button variant="soft" size="sm" icon={Target} to={drillPath(g.kind, t.tag)} aria-label={`Drill ${t.label}, ${open} open`} className="shrink-0">
                          Drill this type
                        </Button>
                      ) : null}
                    </div>
                    <AnimatePresence initial={false}>
                      {t.items.map((m) => <MistakeCard key={m.key} mistake={m} />)}
                    </AnimatePresence>
                  </div>
                );
              })}
            </SkillScope>
          ))
        )}
        {list.length > limit ? (
          <Button variant="outline" className="self-center" onClick={() => setLimit((l) => l + PAGE)}>Show {Math.min(PAGE, list.length - limit)} more</Button>
        ) : null}
      </div>

      <aside className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-6" aria-label="Mistake summary">
        <Panel title="Your trickiest areas" padding="md">
          {targets.length === 0 ? (
            <p className="text-sm text-muted">No open mistakes. Brilliant work.</p>
          ) : (
            <>
              <p className="mb-2 text-sm text-muted">Tap a question type for a short drill on it.</p>
              <DrillTargetList targets={targets.slice(0, 5)} label="Open mistakes by type" />
            </>
          )}
        </Panel>
        <Card tone="soft" padding="md" className="flex items-center gap-4">
          <div className="relative grid size-16 shrink-0 place-items-center rounded-full bg-good-soft">
            <Check aria-hidden="true" className="size-8 text-good" strokeWidth={3} />
          </div>
          <div>
            <p className="tabular font-display text-2xl font-extrabold text-ink">{formatCount(summary.resolved)} <span className="text-base font-bold text-muted">of {formatCount(summary.total)}</span></p>
            <p className="text-sm text-muted">mistakes turned into lessons</p>
          </div>
        </Card>
      </aside>
    </div>
  );
}

function MistakeCard({ mistake: m }: { mistake: MistakeEntry }) {
  const reduce = useReducedMotion();
  const resolve = () => {
    useProgress.getState().resolveMistake(m.key);
    play('correct');
    toast.success('Nice, marked as learned', {
      id: `mistake-${m.key}`,
      action: { label: 'Undo', onClick: () => useProgress.setState((s) => ({ mistakes: reopened(s.mistakes, m.key) })) },
    });
  };
  return (
    <motion.div
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: 40, transition: { duration: 0.2 } }}
    >
      <Card padding="md" as="article" className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 text-sm font-semibold text-muted">
            <span className="text-skill-ink">{m.title || kindLabel(m.kind)}</span> · {formatRelative(m.at)}
          </p>
          {m.resolved ? <span className="shrink-0 rounded-full bg-good-soft px-2.5 py-0.5 text-xs font-bold text-good-ink">Resolved</span> : null}
        </div>
        <p className="whitespace-pre-line font-semibold text-ink">{m.prompt}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Answer tone="bad" label="Your answer" text={m.given || 'No answer'} />
          <Answer tone="good" label="Correct answer" text={m.expected} />
        </div>
        {m.explanation ? <p className="rounded-2xl bg-surface-2 p-3 text-[0.9375rem] text-ink">{m.explanation}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" size="sm" icon={RotateCcw} to={routeFor(m.kind, m.refId)}>Practise again</Button>
          {m.resolved ? null : <Button variant="soft" size="sm" icon={Check} onClick={resolve}>Got it</Button>}
        </div>
      </Card>
    </motion.div>
  );
}

function Answer({ tone, label, text }: { tone: 'good' | 'bad'; label: string; text: string }) {
  const Icon = tone === 'good' ? Check : X;
  return (
    <div className={tone === 'good' ? 'rounded-2xl bg-good-soft p-3' : 'rounded-2xl bg-bad-soft p-3'}>
      <p className={tone === 'good' ? 'flex items-center gap-1.5 text-[0.8125rem] font-bold text-good-ink' : 'flex items-center gap-1.5 text-[0.8125rem] font-bold text-bad-ink'}>
        <Icon aria-hidden="true" className="size-4" strokeWidth={3} />
        {label}
      </p>
      <p className="mt-0.5 break-words font-bold text-ink">{text}</p>
    </div>
  );
}
