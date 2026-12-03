/**
 * The bottom dock, floating above the page: "Skip" and a big "Check" while answering; after checking, the
 * feedback banner with the right answer, the explanation, Nimbus's reaction and "Continue".
 */
import type { Ref } from 'react';
import { ArrowRight, Flame } from 'lucide-react';
import { Button, Feedback, Kbd } from '@/ui';
import { Mascot, type MascotMood } from '@/graphics/art';

export interface DockProps {
  phase: 'answering' | 'checked';
  ready: boolean;
  onCheck: () => void;
  onSkip: () => void;
  onContinue: () => void;
  correct: boolean;
  title: string;
  mood: MascotMood;
  milestone: boolean;
  /** Right answer as text; shown when the answer was wrong. */
  expected: string;
  explanation?: string;
  continueRef: Ref<HTMLElement>;
  last: boolean;
}

/** Answers up to this length are repeated in the banner. */
const SHORT_ANSWER = 60;

export function Dock(props: DockProps) {
  const { phase, ready, onCheck, onSkip, onContinue, correct, title, mood, milestone, expected, explanation, continueRef, last } = props;
  // Every view highlights the right answer in place, so a long one is not repeated here (it would crowd the screen).
  const showAnswer = !correct && expected.length > 0 && expected.length <= SHORT_ANSWER;
  return (
    <div className="sticky bottom-[calc(var(--c9-dock-offset,0px)+max(0.75rem,env(safe-area-inset-bottom)))] z-20 mt-auto">
      {phase === 'answering' ? (
        <div className="flex items-center gap-3 rounded-3xl border border-line/70 bg-surface/90 p-2.5 shadow-raised backdrop-blur-lg sm:p-3">
          <Button variant="ghost" size="lg" onClick={onSkip} className="px-5 text-muted">
            Skip
          </Button>
          <span className="ml-auto hidden items-center gap-1.5 text-sm text-muted lg:inline-flex" aria-hidden="true">
            Press <Kbd>Enter</Kbd>
          </span>
          <Button size="lg" onClick={onCheck} disabled={!ready} className="min-w-40 max-sm:ml-auto max-sm:flex-1">
            Check
          </Button>
        </div>
      ) : (
        <div className="relative flex items-end gap-3">
          <span className="hidden shrink-0 pb-1 sm:block">
            <Mascot key={mood + title} mood={mood} size={88} animated className="animate-pop" />
          </span>
          <span className="pointer-events-none absolute -top-12 right-3 sm:hidden">
            <Mascot key={`m-${mood}${title}`} mood={mood} size={56} className="animate-pop" />
          </span>
          <Feedback
            state={correct ? 'correct' : 'wrong'}
            title={title}
            icon={milestone ? Flame : undefined}
            className="min-w-0 flex-1 rounded-3xl shadow-raised"
            action={
              <Button ref={continueRef} size="lg" iconRight={ArrowRight} onClick={onContinue} className="min-w-40">
                {last ? 'See results' : 'Continue'}
              </Button>
            }
          >
            {showAnswer ? (
              <p className="font-semibold">
                Answer: <span className="text-good-ink">{expected}</span>
              </p>
            ) : null}
            {explanation ? (
              // Long explanations scroll inside the banner, so the exercise and Continue both stay on screen.
              <p tabIndex={0} role="region" aria-label="Explanation" className="max-h-[min(30dvh,12rem)] overflow-y-auto overscroll-contain pr-1 text-muted outline-none focus-visible:ring-2 focus-visible:ring-skill/40">
                {explanation}
              </p>
            ) : null}
          </Feedback>
        </div>
      )}
    </div>
  );
}
