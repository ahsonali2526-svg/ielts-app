/**
 * /welcome: the first-run flow, one question per screen, with Nimbus reacting over the sky. When the learner is
 * already onboarded it opens pre-filled as "Edit your goals". Nothing is written to the profile until the last step.
 */
import { ArrowLeft, ArrowRight, Rocket, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { useBackHandler } from '@/lib/backStack';
import { dayKey } from '@/lib/dates';
import { play } from '@/lib/sound';
import { takenPlacement, useProfile } from '@/store';
import { Button, Dots, IconButton, Page, PageHeader, useReducedMotion } from '@/ui';
import { Stage } from './components/Stage';
import { clearFlow, readFlow, saveFlow } from './draftStore';
import { LevelCheck } from './LevelCheck';
import { STEP_COUNT, STEP_IDS, canContinue, clampCurrent, clampStep, draftFromProfile, emptyDraft, profilePatch, type Draft, type StepId } from './logic';
import { nimbusLine } from './nimbus';
import { outcomeFromPlacement, suggestedBand, toPlacement, type PlacementOutcome } from './placement';
import { stepCopy } from './stepCopy';
import { LevelStep, TargetStep } from './steps/BandSteps';
import { DateStep, GoalStep, ModuleStep } from './steps/ChoiceSteps';
import { NameStep, WelcomeStep } from './steps/IntroSteps';
import { PlanStep } from './steps/PlanStep';
import { useConfettiBurst } from './useConfettiBurst';

/** Steps with a secondary Skip button (the date step has its own "I haven't booked yet" card). */
const SKIPPABLE: ReadonlySet<StepId> = new Set(['name']);

/** `/welcome?placement=1` (Settings) opens an onboarded learner's goals straight on the placement test. */
const LEVEL_STEP = STEP_IDS.indexOf('level');

function initialState(editing: boolean, profile: ReturnType<typeof useProfile.getState>['profile'], direct = false): { step: number; draft: Draft } {
  if (editing) return { step: direct ? LEVEL_STEP : 0, draft: draftFromProfile(profile) };
  return readFlow() ?? { step: 0, draft: emptyDraft() };
}

/** Each step (and the level check) starts at the top, like a new page: the shell only does this when the path changes. */
function toTop() {
  try {
    window.scrollTo({ top: 0, behavior: 'instant' });
  } catch {
    /* old browsers: staying in place is fine */
  }
}

export function WelcomeScreen() {
  const profile = useProfile((s) => s.profile);
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const reduce = useReducedMotion();
  const [editing] = useState(() => profile.onboarded);
  // Opened from Settings to retake the placement test: closing the test goes back there.
  const [direct] = useState(() => editing && params.get('placement') === '1');
  const [state, setState] = useState(() => initialState(editing, profile, direct));
  const [dir, setDir] = useState(1);
  const [checking, setChecking] = useState(direct);
  // The latest placement result: this session's, or the one saved in the profile.
  const [check, setCheck] = useState<PlacementOutcome | null>(() => {
    const saved = takenPlacement(profile.placement);
    return saved ? outcomeFromPlacement(saved) : null;
  });
  const confetti = useRef<HTMLCanvasElement>(null);
  // Guards against a double tap on the last button (one save, one sound, one navigation).
  const finished = useRef(false);

  const step = clampStep(state.step);
  const id: StepId = STEP_IDS[step] ?? 'welcome';
  const { draft } = state;
  const copy = stepCopy(id, editing);
  const line = nimbusLine(id, draft, { editing });
  const ready = canContinue(id, draft);
  const last = step === STEP_COUNT - 1;

  useConfettiBurst(confetti, id === 'plan' && !checking);

  // Remember an unfinished first run for this tab, so a reload lands on the same step.
  useEffect(() => {
    if (!editing) saveFlow({ step, draft });
  }, [editing, step, draft]);

  // The phone's Back button steps back through the flow like the Back arrow; on the first step it goes on to the
  // app-wide rules (leave the app on a first run). The placement test answers Back itself while it is open.
  useBackHandler(() => {
    if (checking || step === 0) return false;
    go(step - 1);
    return true;
  });

  const update = (patch: Partial<Draft>) => setState((s) => ({ ...s, draft: { ...s.draft, ...patch } }));
  const go = (to: number) => {
    setDir(to > step ? 1 : -1);
    setState((s) => ({ ...s, step: clampStep(to) }));
    toTop();
  };
  const openCheck = (open: boolean) => {
    setChecking(open);
    toTop();
  };
  const next = () => {
    if (!canContinue(id, draft)) return;
    if (last) return finish();
    try {
      play('tap');
    } catch {
      /* sound is optional */
    }
    go(step + 1);
  };
  // Skipping keeps whatever is there (an unbooked date is saved as "not booked").
  const skip = () => go(step + 1);
  const exitTo = (fallback = '/') => {
    const from = (location.state as { from?: unknown } | null)?.from;
    return typeof from === 'string' && from.startsWith('/') && !from.startsWith('/welcome') ? from : fallback;
  };
  function finish() {
    if (finished.current) return;
    finished.current = true;
    const store = useProfile.getState();
    store.updateProfile(profilePatch(draft, store.profile, dayKey()));
    clearFlow();
    try {
      play('complete');
    } catch {
      /* sound is optional */
    }
    navigate(exitTo(), { replace: true });
  }

  if (checking) {
    return (
      <LevelCheck
        module={draft.module}
        onClose={() => (direct ? navigate(exitTo('/settings'), { replace: true }) : openCheck(false))}
        onResult={(outcome) => {
          setCheck(outcome);
          // The placement result is a measurement, so it is kept at once (not only when the goals are saved). The
          // single current band follows it, in the draft and, for a returning learner, in the profile too.
          const band = suggestedBand(outcome);
          const currentBand = band === null ? null : clampCurrent(band);
          if (currentBand !== null) update({ currentBand });
          useProfile.getState().updateProfile({ placement: toPlacement(outcome, dayKey()), ...(editing && currentBand !== null ? { currentBand } : {}) });
        }}
      />
    );
  }

  const body = (() => {
    const props = { draft, update, next, editing };
    switch (id) {
      case 'welcome':
        return <WelcomeStep />;
      case 'name':
        return <NameStep {...props} />;
      case 'module':
        return <ModuleStep {...props} />;
      case 'target':
        return <TargetStep {...props} />;
      case 'level':
        return <LevelStep {...props} placement={check} onStartCheck={() => openCheck(true)} />;
      case 'date':
        return <DateStep {...props} />;
      case 'goal':
        return <GoalStep {...props} />;
      case 'plan':
        return <PlanStep {...props} />;
    }
  })();

  const primaryLabel = id === 'welcome' ? (editing ? 'Edit my goals' : "Let's begin") : last ? (editing ? 'Save my goals' : 'Start learning') : 'Continue';

  return (
    <Page skill="brand" width="default" title={editing ? 'Edit your goals' : 'Welcome'} className="flex min-h-dvh flex-col pb-6 lg:pb-10">
      <canvas ref={confetti} aria-hidden className="pointer-events-none fixed inset-0 z-50 size-full" />
      <div className="mb-4 flex h-11 items-center justify-between gap-3 lg:mb-6">
        <div className="w-11">
          {step > 0 ? <IconButton label="Back" icon={ArrowLeft} variant="soft" round onClick={() => go(step - 1)} tooltip={false} /> : null}
        </div>
        <Dots count={STEP_COUNT} current={step} noun="Step" onSelect={editing ? (i) => go(i) : undefined} />
        <div className="flex w-11 justify-end">
          {editing ? <IconButton label="Close without saving" icon={X} variant="ghost" round onClick={() => navigate(exitTo(), { replace: true })} /> : null}
        </div>
      </div>

      <div className="grid flex-1 items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
        <Stage line={line} stepKey={id} className="lg:sticky lg:top-8" />

        <div className="flex min-h-full flex-col">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.section
              key={id}
              custom={dir}
              aria-label={copy.title}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: 28 * dir }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -28 * dir }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              className="flex-1"
            >
              <PageHeader eyebrow={`Step ${step + 1} of ${STEP_COUNT}`} title={copy.title} subtitle={copy.subtitle} className="mb-5 sm:mb-6" />
              {body}
            </motion.section>
          </AnimatePresence>

          <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex flex-col-reverse gap-2 bg-linear-to-t from-bg from-70% to-transparent px-4 pb-[max(1rem,var(--sa-bottom))] pt-6 sm:-mx-6 sm:flex-row sm:items-center sm:justify-end sm:px-6 lg:mx-0 lg:px-0 lg:pb-6">
            {SKIPPABLE.has(id) && !(id === 'name' && draft.name.trim()) ? (
              <Button variant="ghost" size="lg" onClick={skip} className="sm:mr-auto">
                Skip
              </Button>
            ) : null}
            <Button size="lg" full iconRight={last ? Rocket : ArrowRight} disabled={!ready} onClick={next} className="sm:w-auto sm:min-w-52">
              {primaryLabel}
            </Button>
          </div>
        </div>
      </div>
    </Page>
  );
}
