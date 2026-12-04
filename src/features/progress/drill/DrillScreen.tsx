/**
 * Route `/progress/drill/:skill/:tag`: a short drill on one question type. An intro says what is in it, the
 * exercise runner asks part 1 (the learner's own open mistakes of that type) and part 2 (fresh items, for grammar),
 * and a summary shows the score, the mistakes cleared from the log and where to practise more of the type.
 */
import { useCallback, useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { ArrowRight, Check, CircleAlert, ListChecks, RotateCcw, Sparkles as SparkIcon, Target } from 'lucide-react';
import { useContent } from '@/content';
import { answerText, ExerciseRunner, promptText, type RunnerResult } from '@/engine/exercises';
import { Mascot, Sparkles } from '@/graphics/art';
import type { ActivityKind } from '@/lib/gamification';
import { useProgress } from '@/store';
import { Button, Card, EmptyState, ErrorState, Page, PageHeader, ProgressRing, Skeleton, Stat } from '@/ui';
import { formatCount, kindLabel, kindSkill } from '../logic/format';
import { tabSearch } from '../logic/tabs';
import { buildDrill, drillOutcome, freshMistake, openOfType, parseDrillParams, skipNote, type DrillItem, type DrillOutcome, type DrillPlan } from './logic';
import { loadDrillSources } from './sources';

const LOG = `/progress${tabSearch('mistakes')}`;

export function DrillScreen() {
  const params = useParams();
  const parsed = parseDrillParams(params.skill, params.tag);
  if (!parsed)
    return (
      <Page skill="brand" title="Drill not found">
        <PageHeader back={LOG} backLabel="Mistake log" title="Drill not found" />
        <ErrorState title="We could not find that drill" message="Pick a question type from your mistake log to drill it." back={LOG} backLabel="Mistake log" />
      </Page>
    );
  return <DrillView key={`${parsed.kind}|${parsed.tag}`} kind={parsed.kind} tag={parsed.tag} />;
}

function DrillView({ kind, tag }: { kind: ActivityKind; tag: string }) {
  // Each round reads the log afresh, so "Drill again" only brings back what is still open.
  const [round, setRound] = useState(0);
  return <DrillRound key={round} kind={kind} tag={tag} onAgain={() => setRound((r) => r + 1)} />;
}

type Phase = 'intro' | 'run' | 'done';

function DrillRound({ kind, tag, onAgain }: { kind: ActivityKind; tag: string; onAgain: () => void }) {
  // A snapshot: answers in this round resolve entries, which must not reshuffle the drill under the learner.
  const [snapshot] = useState(() => useProgress.getState().mistakes);
  const [seed] = useState(() => `drill-${Date.now()}`);
  const open = useMemo(() => openOfType(snapshot, kind, tag), [snapshot, kind, tag]);
  const { data, loading, error } = useContent(() => loadDrillSources(kind, tag, open, snapshot), [kind, tag, open, snapshot]);
  const plan = useMemo(() => (data ? buildDrill(snapshot, kind, tag, data, seed) : null), [data, snapshot, kind, tag, seed]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [outcome, setOutcome] = useState<DrillOutcome | null>(null);
  const skill = kindSkill(kind);

  const finish = useCallback(
    (r: RunnerResult) => {
      if (!plan) return;
      const o = drillOutcome(plan, r);
      const store = useProgress.getState();
      for (const item of o.cleared) store.resolveMistake(item.key);
      if (o.freshWrong.length > 0) store.addMistakes(o.freshWrong.map(freshMistake));
      setOutcome(o);
      setPhase('done');
      scrollTop();
    },
    [plan],
  );
  const exit = useCallback(() => setPhase('intro'), []);

  const label = plan?.label ?? tag;
  const title = `${label} drill`;

  if (phase === 'run' && plan && plan.items.length > 0) {
    return <ExerciseRunner exercises={plan.items.map((i) => i.exercise)} title={title} skill={skill} xpKind={kind} onFinish={finish} onExit={exit} />;
  }

  return (
    <Page skill={skill} width="narrow" title={phase === 'done' ? `${title}: result` : title} className="flex flex-col gap-5">
      <PageHeader
        back={LOG}
        backLabel="Mistake log"
        eyebrow={phase === 'done' ? 'Drill complete' : `${kindLabel(kind)} drill`}
        eyebrowIcon={Target}
        title={label}
        subtitle={phase === 'done' ? undefined : 'A short set on one question type, built from your own mistakes.'}
        art={phase === 'done' ? undefined : <Mascot mood="think" size={96} animated />}
      />
      {loading ? (
        <Card padding="lg" className="flex flex-col gap-3" aria-busy="true">
          <Skeleton variant="text" lines={3} />
        </Card>
      ) : error || !plan ? (
        <ErrorState error={error} message="This drill did not load. Try again from your mistake log." back={LOG} backLabel="Mistake log" />
      ) : phase === 'done' && outcome ? (
        <DrillSummary plan={plan} outcome={outcome} onAgain={onAgain} />
      ) : (
        <DrillIntro plan={plan} onStart={() => setPhase('run')} />
      )}
    </Page>
  );
}

function scrollTop() {
  try {
    window.scrollTo({ top: 0 });
  } catch {
    /* jsdom and old browsers */
  }
}

const questions = (n: number) => (n === 1 ? '1 question' : `${formatCount(n)} questions`);

function DrillIntro({ plan, onStart }: { plan: DrillPlan; onStart: () => void }) {
  const note = skipNote(plan);
  if (plan.items.length === 0) {
    const clear = plan.open === 0;
    return (
      <EmptyState
        icon={clear ? Check : CircleAlert}
        title={clear ? 'Nothing left to drill here' : 'These mistakes need the full set'}
        body={clear ? 'You have no open mistakes of this type. Brilliant work.' : note}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {plan.more ? <Button variant="skill" iconRight={ArrowRight} to={plan.more.to}>{plan.more.label}</Button> : null}
            <Button variant="soft" to={LOG}>Back to the log</Button>
          </div>
        }
      />
    );
  }
  return (
    <Card padding="lg" className="flex flex-col gap-5">
      <ol className="flex flex-col gap-3">
        <Part
          n={1}
          title="Your mistakes"
          detail={`${questions(plan.own)} you got wrong before. Right first time clears ${plan.own === 1 ? 'it' : 'them'} from your log.`}
        />
        {plan.fresh > 0 ? (
          <Part n={2} title="Fresh practice" detail={`${questions(plan.fresh)} of the same type you have not missed.`} />
        ) : plan.more ? (
          <Part n={2} title="Practise more of this type" detail={`After the drill, try ${plan.more.label.charAt(0).toLowerCase()}${plan.more.label.slice(1)}.`} />
        ) : null}
      </ol>
      {note ? <p className="rounded-2xl bg-warn-soft p-3 text-[0.9375rem] text-warn-ink">{note}</p> : null}
      {plan.later > 0 ? <p className="text-sm text-muted">{plan.later === 1 ? '1 more mistake waits' : `${formatCount(plan.later)} more mistakes wait`} for your next drill.</p> : null}
      <Button size="lg" variant="skill" icon={Target} onClick={onStart} className="w-full sm:w-auto sm:self-start">
        Start the drill ({questions(plan.items.length)})
      </Button>
    </Card>
  );
}

function Part({ n, title, detail }: { n: number; title: string; detail: string }) {
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden="true" className="tabular grid size-8 shrink-0 place-items-center rounded-full bg-skill-soft font-display font-extrabold text-skill-ink">{n}</span>
      <div className="min-w-0">
        <p className="font-bold text-ink">
          <span className="sr-only">Part {n}: </span>
          {title}
        </p>
        <p className="text-[0.9375rem] text-muted">{detail}</p>
      </div>
    </li>
  );
}

function DrillSummary({ plan, outcome, onAgain }: { plan: DrillPlan; outcome: DrillOutcome; onAgain: () => void }) {
  const { kind, tag } = plan;
  const stillOpen = useProgress((s) => s.mistakes.reduce((n, m) => n + (!m.resolved && m.kind === kind && (m.tag?.trim() ?? '') === tag ? 1 : 0), 0));
  const pct = outcome.total > 0 ? outcome.correct / outcome.total : 0;
  const tone = pct >= 0.8 ? 'good' : pct >= 0.5 ? 'skill' : 'warn';
  const note = skipNote(plan);
  const headline = outcome.cleared.length > 0 && outcome.stillOpen.length === 0 ? 'Every mistake cleared!' : pct >= 0.7 ? 'Nicely done' : 'Good practice';

  return (
    <div className="flex flex-col gap-5">
      <Card padding="lg" className="flex flex-col items-center gap-4 text-center">
        <div className="relative">
          <ProgressRing value={pct * 100} size={152} thickness={13} tone={tone} label="Score">
            <span className="flex flex-col items-center">
              <span className="tabular font-display text-4xl leading-none font-extrabold text-ink">{Math.round(pct * 100)}%</span>
              <span className="mt-1 text-sm font-semibold text-muted">{outcome.correct} of {outcome.total} right</span>
            </span>
          </ProgressRing>
          {pct >= 0.8 ? <Sparkles size={40} className="absolute -top-2 -left-6 text-gold" /> : null}
        </div>
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">{headline}</h2>
        <div className="grid w-full grid-cols-2 gap-2.5 text-left sm:gap-4">
          <Stat icon={Check} tone="good" label="Cleared" value={outcome.cleared.length} unit={outcome.cleared.length === 1 ? 'mistake' : 'mistakes'} className="min-w-0" />
          <Stat icon={ListChecks} tone="warn" label="Still open" value={stillOpen} unit={`of this type`} className="min-w-0" />
        </div>
      </Card>

      {outcome.cleared.length > 0 ? (
        <section aria-labelledby="drill-cleared" className="flex flex-col gap-2.5">
          <h2 id="drill-cleared" className="px-1 font-display text-lg font-extrabold text-ink">Cleared from your log</h2>
          <ul className="flex flex-col gap-2">
            {outcome.cleared.map((item) => <ClearedRow key={item.key} item={item} />)}
          </ul>
        </section>
      ) : null}

      {outcome.stillOpen.length > 0 || outcome.freshWrong.length > 0 || note ? (
        <Card tone="soft" padding="md" className="flex flex-col gap-2 text-[0.9375rem] text-ink">
          {outcome.stillOpen.length > 0 ? (
            <p>{outcome.stillOpen.length === 1 ? '1 mistake stays' : `${outcome.stillOpen.length} mistakes stay`} in your log to try again later.</p>
          ) : null}
          {outcome.freshWrong.length > 0 ? (
            <p>{outcome.freshWrong.length === 1 ? '1 new slip was' : `${outcome.freshWrong.length} new slips were`} added to your log.</p>
          ) : null}
          {note ? <p className="text-muted">{note}</p> : null}
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button variant="skill" icon={ListChecks} to={LOG}>Back to the mistake log</Button>
        {stillOpen > 0 ? <Button variant="soft" icon={RotateCcw} onClick={onAgain}>Drill again</Button> : null}
        {plan.more ? <Button variant="ghost" icon={SparkIcon} to={plan.more.to}>{plan.more.label}</Button> : null}
      </div>
    </div>
  );
}

function ClearedRow({ item }: { item: DrillItem }) {
  return (
    <li className="flex items-start gap-3 rounded-2xl bg-good-soft p-3">
      <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-good" strokeWidth={3} />
      <div className="min-w-0">
        <p className="line-clamp-2 font-semibold text-ink">{promptText(item.exercise)}</p>
        <p className="text-sm text-good-ink">
          <span className="font-bold">Answer: </span>
          {answerText(item.exercise)}
        </p>
      </div>
    </li>
  );
}
