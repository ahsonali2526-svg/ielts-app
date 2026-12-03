import { Link } from 'react-router';
import { ArrowRight, ChevronRight, Clock, NotebookPen, RotateCcw, Sparkles, TrendingUp } from 'lucide-react';
import { manifest } from '@/content';
import { summarizeByType, type MarkResult } from '@/engine/questions';
import { Mascot, XpGem } from '@/graphics/art';
import { BandBadge, Button, Card, ProgressBar, ProgressRing, cx, formatClock, useIsMobile } from '@/ui';
import { bandFor, guideArticleFor, scaledTo40, TIMED_SECONDS, verdictFor, type ReadingModule } from '../logic';
import type { ReadMode } from '../session';

export interface Outcome {
  result: MarkResult;
  seconds: number;
  xp: number;
  /** Wrong or blank answers added to the mistakes log. */
  logged: number;
  /** Earlier mistakes on this passage that are now right (marked resolved). */
  fixed: number;
}

interface ResultSummaryProps {
  outcome: Outcome;
  module: ReadingModule;
  mode: ReadMode;
  nextId: string | null;
  onRetry: () => void;
}

const TILE = 'rounded-2xl bg-surface/85 px-3.5 py-3 ring-1 ring-line/70';
const toneFor = (pct: number) => (pct >= 0.75 ? 'good' : pct >= 0.5 ? 'warn' : 'bad');

/** The review header: verdict, score, band estimate, time, XP, accuracy by question type with guide links. */
export function ResultSummary({ outcome, module, mode, nextId, onRetry }: ResultSummaryProps) {
  const mobile = useIsMobile();
  const { result, seconds } = outcome;
  const pct = result.total ? result.correct / result.total : 0;
  const verdict = verdictFor(result.correct, result.total);
  const band = bandFor(module, result.correct, result.total);
  const rows = summarizeByType(result, 'order');

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="relative bg-linear-to-br from-skill-soft via-surface to-surface p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <Mascot mood={verdict.mood} size={mobile ? 72 : 96} animated className="shrink-0" />
            <div className="min-w-0">
              <h2 className="animate-pop font-display text-2xl font-extrabold tracking-tight text-ink">{verdict.title}</h2>
              <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted">{verdict.message}</p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
            <div className={cx(TILE, 'flex items-center gap-3')}>
              <ProgressRing value={Math.round(pct * 100)} size={44} thickness={5} tone={toneFor(pct)} label="Score">
                <span className="text-xs font-extrabold tabular text-ink">{Math.round(pct * 100)}%</span>
              </ProgressRing>
              <div>
                <p className="font-display text-xl font-extrabold leading-none text-ink tabular">
                  {result.correct}
                  <span className="text-base text-muted">/{result.total}</span>
                </p>
                <p className="mt-1 text-[0.8125rem] text-muted">correct</p>
              </div>
            </div>
            <div className={TILE}>
              <p className="flex items-center gap-2">
                <TrendingUp aria-hidden="true" className="size-4 text-info-ink" />
                <BandBadge band={band} size="sm" />
              </p>
              <p className="mt-1.5 text-[0.8125rem] text-muted tabular">Band estimate, about {scaledTo40(result.correct, result.total)} of 40</p>
            </div>
            <div className={TILE}>
              <p className="flex items-center gap-2 font-display text-xl font-extrabold leading-none text-ink tabular">
                <Clock aria-hidden="true" className="size-4 text-warn-ink" />
                {formatClock(seconds)}
              </p>
              <p className="mt-1.5 text-[0.8125rem] text-muted">{mode === 'timed' ? `used of ${formatClock(TIMED_SECONDS)}` : 'relaxed reading'}</p>
            </div>
            <div className={TILE}>
              <p className="flex items-center gap-2 font-display text-xl font-extrabold leading-none text-ink tabular">
                <XpGem size={18} />+{outcome.xp}
              </p>
              <p className="mt-1.5 text-[0.8125rem] text-muted">XP earned</p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            {nextId ? (
              <Button to={`/reading/${nextId}`} size="lg" iconRight={ArrowRight}>
                Next passage
              </Button>
            ) : null}
            <Button variant="outline" size="lg" icon={RotateCcw} onClick={onRetry}>
              Try again
            </Button>
          </div>
        </div>

        <div className="border-t border-line p-5 sm:p-6 lg:border-l lg:border-t-0">
          <h3 className="text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-muted">By question type</h3>
          <ul className="mt-2 divide-y divide-line">
            {rows.map((row) => {
              const article = guideArticleFor(row.type, manifest.articles);
              return (
                <li key={row.type} className="py-3">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="text-[0.9375rem] font-semibold text-ink">{row.label}</span>
                    <span className="shrink-0 text-sm font-bold text-muted tabular">
                      {row.correct} of {row.total}
                    </span>
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    <ProgressBar value={Math.round(row.pct * 100)} size="sm" tone={toneFor(row.pct)} aria-label={`${row.label}: ${row.correct} of ${row.total}`} className="flex-1" />
                    {article ? (
                      <Link
                        to={`/guide/article/${article.id}`}
                        className="inline-flex min-h-9 shrink-0 items-center gap-0.5 rounded-full px-2 text-sm font-semibold text-skill-ink hover:bg-skill-soft"
                        aria-label={`Guide to ${row.label}`}
                      >
                        Guide
                        <ChevronRight aria-hidden="true" className="size-4" />
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-start gap-2 text-sm leading-relaxed text-muted">
            {outcome.logged ? <NotebookPen aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-skill-ink" /> : <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-gold" />}
            <span>
              {outcome.logged
                ? `${outcome.logged === 1 ? 'One answer' : `${outcome.logged} answers`} went into your mistakes log.`
                : 'Nothing for your mistakes log this time.'}
              {outcome.fixed ? ` ${outcome.fixed} old ${outcome.fixed === 1 ? 'mistake is' : 'mistakes are'} now fixed.` : ''}{' '}
              <Link to="/progress" className="font-semibold text-skill-ink underline underline-offset-2">
                See your progress
              </Link>
            </span>
          </p>
        </div>
      </div>
      <p className="border-t border-line px-5 py-2.5 text-xs text-muted sm:px-6">Band estimates from one passage are a rough guide: the real paper has 40 questions.</p>
    </Card>
  );
}
