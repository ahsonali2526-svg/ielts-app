/** After practice: this run's score, the best so far, what went into the mistakes log, and the two ways on. */
import { ArrowRight, BookOpen, ClipboardList, RotateCcw, Trophy } from 'lucide-react';
import type { GrammarEntry } from '@/content';
import { Mascot, Sparkles } from '@/graphics/art';
import { Badge, Button, Card, ProgressRing, cx } from '@/ui';
import { categoryLabel, isNewBest, levelLabel } from '../logic';
import { categoryIcon } from '../meta';

export interface LessonResultProps {
  title: string;
  correct: number;
  total: number;
  bestPct: number | null;
  /** Best before this round; null on a first go. */
  prevBestPct?: number | null;
  logged: number;
  next: GrammarEntry | null;
  onReview: () => void;
  onAgain: () => void;
}

function verdict(pct: number): { title: string; body: string } {
  if (pct >= 0.9) return { title: 'Outstanding!', body: 'You have this one under control. Use it in your next essay.' };
  if (pct >= 0.7) return { title: 'Great work', body: 'A solid score. One more round will make it automatic.' };
  if (pct >= 0.5) return { title: 'Good progress', body: 'You are getting there. Read the tricky parts again, then retry.' };
  return { title: 'A useful first go', body: 'Every slip you made is saved. Review the lesson and try again.' };
}

export function LessonResult({ correct, total, bestPct, prevBestPct = null, logged, next, onReview, onAgain }: LessonResultProps) {
  const pct = total > 0 ? correct / total : 0;
  const v = verdict(pct);
  // A weak score makes reviewing the one obvious next step.
  const weak = pct < 0.5;
  const isBest = isNewBest(pct, prevBestPct);
  const tone = pct >= 0.8 ? 'good' : pct >= 0.5 ? 'skill' : 'warn';
  return (
    <div className="mx-auto max-w-2xl">
      <Card padding="lg" className="relative overflow-hidden text-center">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 -z-0 h-40 bg-linear-to-b from-skill-soft to-transparent" />
        <div className="relative">
          <div className="relative mx-auto w-fit">
            {pct >= 0.8 ? <Sparkles size={40} className="absolute -top-2 -left-8 text-gold" /> : null}
            <Mascot mood={pct >= 0.8 ? 'cheer' : pct >= 0.5 ? 'proud' : 'think'} size={128} animated />
          </div>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink">{v.title}</h2>
          <p className="mx-auto mt-2 max-w-md text-base leading-relaxed text-muted">{v.body}</p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-6">
            <ProgressRing value={pct * 100} size={112} thickness={11} tone={tone} label="This round">
              <span className="flex flex-col items-center leading-none">
                <span className="font-display text-2xl font-extrabold text-ink tabular">{Math.round(pct * 100)}%</span>
                <span className="mt-1 text-xs font-semibold text-muted tabular">
                  {correct} of {total}
                </span>
              </span>
            </ProgressRing>
            <div className="space-y-2 text-left">
              {bestPct !== null ? (
                <p className="flex items-center gap-2 text-[0.9375rem] font-semibold text-ink">
                  <Trophy aria-hidden="true" className="size-5 text-gold" />
                  Best score {Math.round(bestPct * 100)}%{isBest ? <Badge tone="gold" size="sm">New best</Badge> : null}
                </p>
              ) : null}
              <p className="flex items-center gap-2 text-[0.9375rem] font-semibold text-ink">
                <ClipboardList aria-hidden="true" className={cx('size-5', logged > 0 ? 'text-warn' : 'text-good')} />
                {logged > 0 ? `${logged} ${logged === 1 ? 'slip' : 'slips'} saved to review` : 'Nothing to review'}
              </p>
            </div>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            {next ? (
              <Button to={`/grammar/${next.id}`} size="lg" variant={weak ? 'outline' : 'primary'} iconRight={ArrowRight} data-autofocus={!weak || undefined}>
                Next lesson
              </Button>
            ) : (
              <Button to="/grammar" size="lg" iconRight={ArrowRight}>
                All lessons
              </Button>
            )}
            <Button variant={weak ? 'primary' : 'outline'} size="lg" icon={BookOpen} onClick={onReview} className={weak ? 'sm:order-first' : undefined}>
              Review the lesson
            </Button>
            <Button variant="ghost" size="lg" icon={RotateCcw} onClick={onAgain}>
              Practise again
            </Button>
          </div>
        </div>
      </Card>

      {next ? <NextCard next={next} /> : null}
    </div>
  );
}

function NextCard({ next }: { next: GrammarEntry }) {
  const Icon = categoryIcon(next.category);
  return (
    <Card to={`/grammar/${next.id}`} className="group mt-4 flex items-center gap-4">
      <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card">
        <Icon className="size-5.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold tracking-wide text-skill-ink uppercase">
          Up next · {levelLabel(next.level)} · {categoryLabel(next.category)}
        </p>
        <p className="mt-0.5 font-display text-lg font-extrabold tracking-tight text-ink">{next.title}</p>
        <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-muted">{next.summary}</p>
      </div>
      <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-skill-ink transition-transform group-hover:translate-x-1" />
    </Card>
  );
}
