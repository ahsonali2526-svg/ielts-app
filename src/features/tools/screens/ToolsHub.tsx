import { useMemo } from 'react';
import { ArrowRight, CalendarDays, Wrench } from 'lucide-react';
import { motion } from 'motion/react';
import { manifest } from '@/content';
import { Mascot, Sparkles } from '@/graphics/art';
import { formatDate } from '@/lib/dates';
import { useProfile, useProgress } from '@/store';
import { Badge, Card, Page, PageHeader, SectionTitle, SkillScope, cx, useReducedMotion } from '@/ui';
import { TestDateField } from '../components/TestDateField';
import { useDoneMap } from '../logic/done';
import { activePlan } from '../logic/plans';
import { CHECKLIST, CHECKLIST_SIZE, checklistKey, countdown, phaseTip } from '../logic/testDay';
import { bestTyping } from '../logic/typingRecord';
import { TOOLS, type ToolId, type ToolMeta } from '../toolList';

/** `/tools`: the countdown at the top, then one card per tool with a live status line. */
export function ToolsHub() {
  const testDate = useProfile((s) => s.profile.testDate);
  const done = useDoneMap();
  const attempts = useProgress((s) => s.attempts);
  const cd = countdown(testDate);
  const tip = phaseTip(cd);

  const status = useMemo<Partial<Record<ToolId, string>>>(() => {
    const out: Partial<Record<ToolId, string>> = {};
    const plans = manifest.studyPlans;
    const active = activePlan(done, plans.map((p) => p.id));
    const entry = active ? plans.find((p) => p.id === active.id) : undefined;
    if (entry) {
      const ticked = Object.keys(done).filter((k) => k.startsWith(`plan/${entry.id}/`)).length;
      out['study-plan'] = `${entry.title}: ${ticked} tasks ticked`;
    } else if (plans.length > 0) out['study-plan'] = `${plans.length} plans to choose from`;
    const ticks = CHECKLIST.flatMap((g) => g.items).filter((i) => done[checklistKey(i.id)] !== undefined).length;
    if (ticks > 0) out['test-day'] = `Checklist: ${ticks} of ${CHECKLIST_SIZE} ready`;
    const best = bestTyping(attempts);
    if (best) out['typing-check'] = `Your best: ${best.wpm} words a minute`;
    return out;
  }, [done, attempts]);

  return (
    <Page title="Tools">
      <PageHeader
        eyebrow="Tools"
        eyebrowIcon={Wrench}
        title="Handy tools for the big day"
        subtitle="Work out your band, plan your weeks, check what you need and get ready for test day."
        art={<Mascot mood="think" size={168} className="h-auto w-full" />}
      />

      <Countdown days={cd.days} title={tip.title} body={tip.body} date={testDate} />

      <section aria-labelledby="tools-list" className="mt-10">
        <SectionTitle title={<span id="tools-list">Your toolbox</span>} subtitle={`${TOOLS.length} tools, all free and offline`} />
        <ul className="grid gap-4 sm:grid-cols-2 lg:gap-5">
          {TOOLS.map((tool, i) => (
            <ToolCard key={tool.id} tool={tool} index={i} status={status[tool.id]} wide={i === 0} />
          ))}
        </ul>
      </section>
    </Page>
  );
}

function Countdown({ days, title, body, date }: { days: number | null; title: string; body: string; date: string | null }) {
  const upcoming = days !== null && days >= 0;
  return (
    <Card tone="gradient" padding="lg" className="relative mt-2 overflow-hidden">
      <Sparkles className="pointer-events-none absolute top-4 right-6 opacity-80" size={36} color="white" />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        {upcoming ? (
          <div className="flex shrink-0 items-baseline gap-2 sm:flex-col sm:items-center sm:gap-0 sm:rounded-3xl sm:bg-on-brand/15 sm:px-6 sm:py-4">
            <span className="font-display text-6xl font-extrabold tabular leading-none tracking-tight">{days}</span>
            <span className="font-display text-lg font-bold">{days === 1 ? 'day to go' : 'days to go'}</span>
          </div>
        ) : (
          <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-3xl bg-on-brand/15">
            <CalendarDays className="size-8" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-extrabold tracking-tight">{title}</p>
          <p className="mt-1 max-w-xl text-pretty text-[0.9375rem] leading-relaxed text-on-brand/90">{body}</p>
          {date && upcoming ? <p className="mt-2 text-sm font-semibold text-on-brand/85">Test on {formatDate(date, 'long')}</p> : null}
        </div>
      </div>
      {upcoming ? null : (
        <div className="relative mt-5 rounded-2xl bg-surface p-4 text-ink shadow-card [text-shadow:none]">
          <TestDateField submitLabel="Start the countdown" />
        </div>
      )}
    </Card>
  );
}

function ToolCard({ tool, index, status, wide }: { tool: ToolMeta; index: number; status?: string; wide: boolean }) {
  const reduce = useReducedMotion();
  const Icon = tool.icon;
  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className={cx(wide && 'sm:col-span-2')}
    >
      <SkillScope skill={tool.scope}>
        <Card to={tool.route} padding="lg" className="group flex h-full items-start gap-4">
          <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card transition-transform group-hover:-rotate-6">
            <Icon className="size-7" strokeWidth={2.25} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="font-display text-lg font-extrabold tracking-tight text-ink">{tool.title}</span>
              <ArrowRight aria-hidden="true" className="size-4 text-skill-ink transition-transform group-hover:translate-x-1" />
            </span>
            <span className="mt-1 block text-pretty text-[0.9375rem] leading-relaxed text-muted">{tool.blurb}</span>
            {status ? (
              <Badge tone="skill" size="sm" className="mt-3">
                {status}
              </Badge>
            ) : null}
          </span>
        </Card>
      </SkillScope>
    </motion.li>
  );
}
