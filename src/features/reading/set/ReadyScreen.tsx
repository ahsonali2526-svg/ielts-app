import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, BookOpenText, Clock, Coffee, FileText, Gauge, ListChecks, Play, RotateCcw, Timer, Trophy } from 'lucide-react';
import { manifest, type QuestionType, type ReadingEntry, type ReadingSet } from '@/content';
import { QUESTION_TYPE_META } from '@/engine/questions';
import { Mascot, TopicArt } from '@/graphics/art';
import { formatDuration } from '@/lib/dates';
import { useProgress } from '@/store';
import { BandBadge, Button, Card, Page, PageHeader, ProgressRing, RadioCard, RadioCardGroup, formatClock, toast } from '@/ui';
import { bandFor, DIFFICULTY_LABELS, eyebrowFor, guideArticleFor, progressKey, resumeMode, SUGGESTED_MINUTES, TIMED_SECONDS } from '../logic';
import { loadSession, type ReadMode } from '../session';

interface ReadyScreenProps {
  set: ReadingSet;
  entry: ReadingEntry;
  onStart: (mode: ReadMode, resume: boolean) => void;
}

function Fact({ icon: Icon, value, label }: { icon: typeof Clock; value: string; label: string }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-surface-2 px-3.5 py-3">
      <Icon aria-hidden="true" className="size-5 shrink-0 text-skill-ink" />
      <span className="min-w-0">
        <span className="block font-display text-[1.0625rem] font-extrabold leading-tight text-ink tabular">{value}</span>
        <span className="block text-[0.8125rem] text-muted">{label}</span>
      </span>
    </li>
  );
}

/** Step one of a passage: what is in it, Timed or Relaxed, and one big button (Resume when answers are saved). */
export function ReadyScreen({ set, entry, onStart }: ReadyScreenProps) {
  const key = progressKey(set.id);
  const saved = useProgress((s) => s.inProgress[key]);
  const best = useProgress((s) => s.best[key]);
  const attempts = useProgress((s) => s.attempts);
  const last = useMemo(() => attempts.find((a) => a.kind === 'reading' && a.refId === set.id), [attempts, set.id]);
  const savedCount = saved ? Object.keys(saved.answers).length : 0;
  // A saved run that has used up its 20 minutes can only carry on without the clock.
  const [mode, setMode] = useState<ReadMode>(() => {
    const meta = saved ? loadSession(set.id) : undefined;
    if (saved && saved.elapsed >= TIMED_SECONDS) return 'relaxed';
    return meta?.mode ?? 'timed';
  });

  const timeUsedUp = saved !== undefined && saved.elapsed >= TIMED_SECONDS;
  const resume = () => {
    const next = resumeMode(mode, saved?.elapsed ?? 0);
    if (next !== mode) toast.info('No clock this time', { description: `This run has used its ${SUGGESTED_MINUTES} minutes, so it carries on relaxed.` });
    onStart(next, true);
  };

  const types = useMemo(() => {
    const counts = new Map<QuestionType, number>();
    for (const g of set.groups) counts.set(g.type, (counts.get(g.type) ?? 0) + g.items.length);
    return [...counts.entries()];
  }, [set.groups]);
  const total = types.reduce((sum, [, n]) => sum + n, 0);

  return (
    <Page skill="reading" title={set.title}>
      <PageHeader
        back="/reading"
        backLabel="All passages"
        eyebrow={eyebrowFor(entry)}
        title={set.title}
        subtitle={set.blurb}
        art={<Mascot mood="read" size={176} animated className="h-auto w-full" />}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <Card padding="none" className="p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <TopicArt topic={set.topic} size={44} />
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">Ready when you are</h2>
          </div>
          <ul className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Fact icon={FileText} value={entry.words.toLocaleString('en-GB')} label="words" />
            <Fact icon={ListChecks} value={String(total)} label="questions" />
            <Fact icon={Clock} value={`${SUGGESTED_MINUTES} min`} label="suggested" />
            <Fact icon={Gauge} value={DIFFICULTY_LABELS[entry.difficulty]} label="level" />
          </ul>

          <RadioCardGroup<ReadMode> label="How do you want to read?" value={mode} onChange={setMode} columns={2} className="mt-6">
            <RadioCard value="timed" icon={Timer} title="Timed" description={`${SUGGESTED_MINUTES}-minute countdown, like the real test.`} />
            <RadioCard value="relaxed" icon={Coffee} title="Relaxed" description="No clock. Read at your own pace." />
          </RadioCardGroup>

          {saved ? (
            <div className="mt-6 rounded-2xl border border-warn/40 bg-warn-soft px-4 py-3.5">
              <p className="font-semibold text-warn-ink">
                You have {savedCount} of {total} answers saved, {formatClock(saved.elapsed)} in.
                {timeUsedUp ? ' Resume carries on without the clock.' : ''}
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Button size="lg" icon={Play} onClick={resume} className="sm:flex-1">
                  Resume
                </Button>
                <Button size="lg" variant="outline" icon={RotateCcw} onClick={() => onStart(mode, false)}>
                  Start again
                </Button>
              </div>
            </div>
          ) : (
            <Button size="lg" full iconRight={ArrowRight} onClick={() => onStart(mode, false)} className="mt-6">
              Start reading
            </Button>
          )}
        </Card>

        <aside className="space-y-5">
          <Card padding="none" className="p-5 sm:p-6">
            <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">In this passage</h2>
            <ul className="mt-3 divide-y divide-line">
              {types.map(([type, n]) => {
                const article = guideArticleFor(type, manifest.articles);
                return (
                  <li key={type} className="py-3 first:pt-1 last:pb-0">
                    <p className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold text-ink">{QUESTION_TYPE_META[type].label}</span>
                      <span className="shrink-0 text-sm font-medium text-muted tabular">{n === 1 ? '1 question' : `${n} questions`}</span>
                    </p>
                    <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">{QUESTION_TYPE_META[type].tip}</p>
                    {article ? (
                      <Link
                        to={`/guide/article/${article.id}`}
                        className="mt-2 inline-flex items-start gap-1.5 rounded-lg text-sm font-semibold leading-snug text-skill-ink hover:underline hover:underline-offset-2"
                      >
                        <BookOpenText aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                        <span>Guide: {article.title}</span>
                      </Link>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </Card>

          {best && last ? (
            <Card padding="none" className="flex items-center gap-4 p-5">
              <ProgressRing value={Math.round(best.pct * 100)} size={64} tone="good" label="Best score">
                <Trophy aria-hidden="true" className="size-5 text-good-ink" />
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-extrabold text-ink tabular">Best {Math.round(best.pct * 100)}%</p>
                <p className="text-sm text-muted">
                  {best.count === 1 ? 'Read once' : `Read ${best.count} times`} · last time {last.correct ?? 0} of {last.total ?? total} in {formatDuration(last.seconds)}
                </p>
              </div>
              <BandBadge band={bandFor(entry.module, Math.round(best.pct * total), total)} size="sm" />
            </Card>
          ) : null}
        </aside>
      </div>
    </Page>
  );
}
