/**
 * The review: the celebratory result header (score, band, by-type breakdown, next steps), then the marked questions
 * beside the recording and its transcript. "Show in transcript" on a question highlights its evidence; every turn
 * can be replayed. Without speech the transcript stands alone and says so. A full-test run ends with a whole-test
 * summary; earlier parts lead on to the next part.
 */
import { useMemo, useRef, useState } from 'react';
import { FileText, ListOrdered, Quote, X } from 'lucide-react';
import { manifest, type ListeningSet } from '@/content';
import { ScriptPlayer, TranscriptView, type ScriptPlayerHandle } from '@/engine/audio';
import { QuestionSetView } from '@/engine/questions';
import { BarList } from '@/graphics/charts';
import { useProgress } from '@/store';
import { BandBadge, Button, Card, Feedback, SectionTitle, cx, useIsMobile } from '@/ui';
import { listeningKey, nextSetId } from '../logic/catalogue';
import { firstRunPart, runStep, runTotals, setHref, type PartScore } from '../logic/run';
import { ResultHeader } from './ResultHeader';
import type { ReviewSummary } from './useSetSession';
import { hasAudio, type VoiceStatus } from './useVoiceStatus';

export interface ReviewStageProps {
  set: ListeningSet;
  review: ReviewSummary;
  voice: VoiceStatus;
  run: PartScore[] | null;
  onRetry: () => void;
}

export function ReviewStage({ set, review, voice, run, onRetry }: ReviewStageProps) {
  const best = useProgress((s) => s.best);
  const mobile = useIsMobile();
  const player = useRef<ScriptPlayerHandle>(null);
  const transcriptBox = useRef<HTMLDivElement>(null);
  const [quote, setQuote] = useState<string | null>(null);
  const [quoteFor, setQuoteFor] = useState<number | null>(null);
  const [turn, setTurn] = useState<number | null>(null);
  const audio = hasAudio(voice);

  const step = useMemo(
    () => runStep(manifest.listening, set, run, { correct: review.result.correct, total: review.result.total }, review.mode),
    [set, run, review.result.correct, review.result.total, review.mode],
  );

  const next = useMemo(() => {
    if (step.kind === 'next') return { href: step.href, label: `On to Part ${step.part}` };
    if (step.kind === 'finished') return null;
    const id = nextSetId(manifest.listening, set.id, (x) => x === set.id || best[listeningKey(x)] !== undefined);
    return id && id !== set.id ? { href: setHref(id), label: 'Next set' } : null;
  }, [step, set.id, best]);

  const showEvidence = (evidence: string, n: number) => {
    // Clear first so pressing the same question again scrolls to its words again.
    setQuote(null);
    setQuoteFor(n);
    window.requestAnimationFrame(() => setQuote(evidence));
    // On a phone the transcript sits below the questions: bring it up. On desktop it is already beside them.
    if (mobile) {
      try {
        transcriptBox.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } catch {
        /* old engines */
      }
    }
  };

  return (
    <div>
      <ResultHeader review={review} next={next} onRetry={onRetry} wholeTest={step.kind === 'finished'}>
        {step.kind === 'finished' ? <FullTestSummary test={set.test} firstPart={firstRunPart(set.part, step.scores.length - 1)} scores={step.scores} /> : null}
        {step.kind === 'next' ? (
          <p className="border-t border-line px-5 py-3 text-sm text-muted sm:px-7">
            Full test: part {set.part} of 4 done. Your band for the whole test comes after Part 4.
          </p>
        ) : null}
      </ResultHeader>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
        <section aria-labelledby="review-questions" className="min-w-0">
          <SectionTitle
            title={<span id="review-questions">Your answers</span>}
            subtitle="Open any question for the explanation and the words that gave the answer."
          />
          <QuestionSetView groups={set.groups} answers={review.answers} onChange={noop} mode="review" result={review.result} onShowEvidence={showEvidence} tips={false} />
        </section>

        <section ref={transcriptBox} aria-labelledby="review-transcript" className="flex min-w-0 scroll-mt-20 flex-col gap-4 lg:sticky lg:top-6">
          <h2 id="review-transcript" className="sr-only">
            Recording and transcript
          </h2>
          {audio ? (
            <ScriptPlayer ref={player} scenario={set.scenario} speakers={set.speakers} script={set.script} mode="practice" title="Listen again" onTurn={setTurn} />
          ) : (
            <Feedback state="info" title="Reading mode">
              This device cannot read the recording aloud, so here is the full transcript. Every answer is in it.
            </Feedback>
          )}
          <Card padding="none" className="overflow-clip">
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill-ink">
                <FileText aria-hidden="true" className="size-4" />
              </span>
              <p className="min-w-0 flex-1 font-display font-bold text-ink">Transcript</p>
            </div>
            {quote ? (
              <div className="flex items-start gap-2.5 border-b border-line bg-skill-soft/60 px-4 py-2.5 text-sm">
                <Quote aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-skill-ink" />
                <p className="min-w-0 flex-1 text-ink">
                  <span className="font-semibold">Question {quoteFor}:</span> the highlighted words give the answer.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuote(null);
                    setQuoteFor(null);
                  }}
                  className="-m-1 grid size-7 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  aria-label="Clear the highlight"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </div>
            ) : (
              <p className="border-b border-line px-4 py-2.5 text-sm text-muted">
                Press <span className="font-semibold text-ink">Show in text</span> on a question to see where its answer was{audio ? ', or play from any turn' : ''}.
              </p>
            )}
            <div tabIndex={0} role="group" aria-label="Transcript" className={cx('overflow-y-auto overscroll-contain p-4', 'max-h-[70dvh] lg:max-h-[calc(100dvh-22rem)] lg:min-h-64')}>
              <TranscriptView
                scenario={set.scenario}
                speakers={set.speakers}
                script={set.script}
                activeTurn={turn}
                highlightQuote={quote}
                onPlayFrom={audio ? (i) => player.current?.playFrom(i) : undefined}
              />
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
}

function noop() {
  /* review mode is read-only */
}

/** The whole-test result at the end of a full-test run: the band from the official table and a bar per part. */
function FullTestSummary({ test, firstPart, scores }: { test: number; firstPart: number; scores: readonly PartScore[] }) {
  const totals = runTotals(scores);
  const complete = scores.length === 4 && totals.total === 40;
  return (
    <div className="border-t border-line bg-skill-soft/40 px-5 py-5 sm:px-7">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card">
          <ListOrdered aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-extrabold tracking-tight text-ink">{complete ? `Full test ${test} complete` : `Test ${test}: ${scores.length} parts done`}</p>
          <p className="text-sm text-muted">
            <span className="font-semibold tabular text-ink">
              {totals.correct} of {totals.total}
            </span>{' '}
            across {scores.length} {scores.length === 1 ? 'part' : 'parts'}
            {complete ? ', marked on the official 40-question scale.' : '.'}
          </p>
        </div>
        <BandBadge band={totals.band} size="md" />
      </div>
      <BarList
        label="Score by part"
        sort="none"
        items={scores.map((s, i) => ({
          label: `Part ${firstPart + i}`,
          value: s.correct,
          max: s.total,
          hint: `${s.correct} of ${s.total}`,
          tone: s.correct / s.total >= 0.75 ? 'good' : s.correct / s.total >= 0.5 ? 'warn' : 'bad',
        }))}
        formatValue={(v) => String(v)}
      />
      <div className="mt-3 flex justify-end">
        <Button variant="ghost" size="sm" to="/progress">
          See all your scores
        </Button>
      </div>
    </div>
  );
}
