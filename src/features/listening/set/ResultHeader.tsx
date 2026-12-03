/**
 * The review's celebratory header: score ring, headline from Nimbus, band estimate, time, and below it accuracy by
 * question type, the score scaled to a full test, the mistakes log note, and the next steps.
 */
import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, BookmarkPlus, Clock3, FileText, Headphones, Lock, RotateCcw, Target } from 'lucide-react';
import { summarizeByType } from '@/engine/questions';
import { Mascot, Sparkles } from '@/graphics/art';
import { BarList } from '@/graphics/charts';
import { marksToNextBand } from '@/lib/scoring';
import { Badge, BandBadge, Button, Card, ProgressRing } from '@/ui';
import { clock, headlineFor, scaledTo40 } from '../logic/review';
import type { ReviewSummary } from './useSetSession';
import { useConfetti } from './useConfetti';

export interface ResultHeaderProps {
  review: ReviewSummary;
  next: { href: string; label: string } | null;
  onRetry: () => void;
  /** Extra block straight under the score (the full-test summary or the run note). */
  children?: ReactNode;
  /** A whole-test result is shown, so skip the "about N of 40" estimate from this part alone. */
  wholeTest?: boolean;
}

export function ResultHeader({ review, next, onRetry, children, wholeTest = false }: ResultHeaderProps) {
  const { result, band, seconds, mode, transcript, mistakesLogged } = review;
  const pct = result.total ? result.correct / result.total : 0;
  const headline = headlineFor(result.correct, result.total, mode);
  const rows = summarizeByType(result);
  const scaled = scaledTo40(result.correct, result.total);
  const toNext = marksToNextBand('listening', scaled, 40);
  const canvas = useRef<HTMLCanvasElement>(null);
  useConfetti(canvas, headline.party);

  return (
    <Card padding="none" className="relative mb-6 overflow-hidden">
      <div className="relative bg-linear-to-br from-skill-soft via-surface to-surface px-5 py-6 sm:px-7 sm:py-7">
        <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
        <div className="relative flex items-center gap-5 sm:gap-7">
          <div className="relative shrink-0">
            <ProgressRing value={pct * 100} size={112} thickness={11} tone={pct >= 0.6 ? 'good' : pct >= 0.3 ? 'skill' : 'warn'} label="Your score" className="sm:hidden">
              <Score correct={result.correct} total={result.total} small />
            </ProgressRing>
            <ProgressRing value={pct * 100} size={136} thickness={12} tone={pct >= 0.6 ? 'good' : pct >= 0.3 ? 'skill' : 'warn'} label="Your score" className="hidden sm:block">
              <Score correct={result.correct} total={result.total} />
            </ProgressRing>
            {headline.party ? <Sparkles size={34} className="absolute -right-2 -top-1 text-gold" /> : null}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-balance font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{headline.title}</h2>
            <p className="mt-1 max-w-lg text-pretty text-[0.9375rem] text-muted sm:text-base">{headline.sub}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted">
                <BandBadge band={band} size="sm" />
                <span>estimate</span>
              </span>
              <Badge tone="neutral" icon={Clock3} className="tabular">
                {clock(seconds)}
              </Badge>
              <Badge tone="neutral" icon={mode === 'exam' ? Lock : Headphones}>
                {mode === 'exam' ? 'Exam mode' : 'Practice mode'}
              </Badge>
              {transcript ? (
                <Badge tone="info" icon={FileText}>
                  Read as a transcript
                </Badge>
              ) : null}
            </div>
          </div>
          <span className="hidden shrink-0 md:block">
            <Mascot mood={headline.mood} size={128} animated />
          </span>
        </div>
      </div>

      {children}

      <div className="grid gap-6 border-t border-line px-5 py-5 sm:px-7 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.08em] text-muted">By question type</p>
          <BarList
            label="Score by question type"
            sort="none"
            items={rows.map((r) => ({ label: r.label, value: Math.round(r.pct * 100), max: 100, hint: `${r.correct} of ${r.total}`, tone: r.pct >= 0.75 ? 'good' : r.pct >= 0.5 ? 'warn' : 'bad' }))}
            formatValue={(v) => `${v}%`}
          />
        </div>
        <ul className="flex flex-col gap-3 text-[0.9375rem] text-ink">
          {wholeTest ? null : (
            <Fact icon={Target}>
              On a full test this is about <strong className="tabular">{scaled} of 40</strong>
              {toNext && toNext.marks > 0 ? `, ${toNext.marks} more ${toNext.marks === 1 ? 'mark' : 'marks'} from band ${toNext.nextBand.toFixed(1)}` : ''}.
            </Fact>
          )}
          <Fact icon={BookmarkPlus}>
            {mistakesLogged > 0 ? (
              <>
                {mistakesLogged} {mistakesLogged === 1 ? 'question' : 'questions'} saved to{' '}
                <Link to="/progress" className="font-semibold text-skill-ink underline underline-offset-4">
                  your mistakes log
                </Link>{' '}
                for later.
              </>
            ) : (
              'Nothing for the mistakes log this time.'
            )}
          </Fact>
          {wholeTest ? null : <li className="text-xs text-muted">Bands from one part are approximate. A full test of 40 questions gives the clearest picture.</li>}
        </ul>
      </div>

      <div className="flex flex-col gap-2.5 border-t border-line bg-surface-2/60 px-5 py-4 sm:flex-row sm:items-center sm:px-7">
        {next ? (
          <Button variant="primary" size="lg" iconRight={ArrowRight} to={next.href} className="sm:order-last sm:ml-auto">
            {next.label}
          </Button>
        ) : (
          <Button variant="primary" size="lg" to="/listening" className="sm:order-last sm:ml-auto">
            All recordings
          </Button>
        )}
        <Button variant="outline" icon={RotateCcw} onClick={onRetry}>
          Try again
        </Button>
        {next ? (
          <Button variant="ghost" to="/listening">
            All recordings
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

function Score({ correct, total, small = false }: { correct: number; total: number; small?: boolean }) {
  return (
    <span className="flex flex-col items-center leading-none">
      <span className={small ? 'font-display text-3xl font-extrabold tabular text-ink' : 'font-display text-4xl font-extrabold tabular text-ink'}>
        {correct}
        <span className={small ? 'text-lg text-muted' : 'text-xl text-muted'}>/{total}</span>
      </span>
      <span className="mt-1 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-muted">correct</span>
    </span>
  );
}

function Fact({ icon: Icon, children }: { icon: typeof Target; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill-ink">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="pt-1">{children}</span>
    </li>
  );
}
