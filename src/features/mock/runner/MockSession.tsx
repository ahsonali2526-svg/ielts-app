import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useBlocker, useNavigate } from 'react-router';
import { LogOut } from 'lucide-react';
import { haptic, play } from '@/lib/sound';
import { useChrome } from '@/shell';
import { useProfile, useProgress } from '@/store';
import { Page, SkillScope, Skeleton, toast, useConfirm } from '@/ui';
import { part1Questions, planFor, task1Kind, type MockContent } from '../content';
import { SECTION_LABEL, TIMING, WARN_AT, type Scope } from '../logic/constants';
import { createState, currentSection, hasStarted, reduce, type MockAction, type MockState } from '../logic/machine';
import { decodeState, progressKey, type SavedMock } from '../logic/persist';
import { partOffsets, testTitle } from '../logic/plan';
import { attemptInput, sectionMistakes } from '../logic/record';
import { scoreMock } from '../logic/score';
import { resultPath } from '../paths';
import { CheckStage } from './CheckStage';
import { useSittingClock, useSittingSave } from './hooks';
import { ListeningStage } from './ListeningStage';
import { MarkingStage } from './MarkingStage';
import { ReadingStage } from './ReadingStage';
import { RunnerBar } from './RunnerBar';
import { SectionIntro } from './SectionIntro';
import { SpeakingStage } from './SpeakingStage';
import { WritingStage } from './WritingStage';

interface MockSessionProps {
  content: MockContent;
  scope: Scope;
  saved: SavedMock | undefined;
}

/** A running sitting: the state machine, its clock, saving, leaving and recording the result. */
export function MockSession({ content, scope, saved }: MockSessionProps) {
  const { test } = content;
  const navigate = useNavigate();
  const confirm = useConfirm();
  const target = useProfile((s) => s.profile.targetBand);
  const plan = useMemo(() => planFor(test, scope, content), [test, scope, content]);
  const [initial] = useState(() => decodeState(saved, plan));
  const [state, rawDispatch] = useReducer((s: MockState, a: MockAction) => reduce(s, a, plan), null, () => initial ?? createState(plan));
  const dispatch = useCallback((a: MockAction) => rawDispatch(a), []);
  const [tapped, setTapped] = useState(false);
  const stage = state.stage;
  const finished = stage.kind === 'finished';
  const counting = stage.kind !== 'intro' && stage.kind !== 'marking' && !finished;
  const started = hasStarted(state);
  const section = currentSection(state, plan);
  const title = testTitle(test);

  useChrome({ hidden: !finished });
  useSittingClock(counting, dispatch);
  const { save } = useSittingSave(state, started && !finished);

  // Leaving asks first; the sitting is saved either way so "Leave" never loses work.
  const leaving = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) => started && !finished && !leaving.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    let live = true;
    void confirm({
      title: 'Leave the test?',
      message: 'Your answers are saved and the clock stops. Continue any time from Mock tests.',
      confirmLabel: 'Leave',
      cancelLabel: 'Stay',
      icon: LogOut,
    }).then((ok) => {
      if (!live) return;
      if (ok) {
        save();
        leaving.current = true;
        blocker.proceed();
      } else blocker.reset();
    });
    return () => {
      live = false;
    };
  }, [blocker, confirm, save]);

  const leave = () => {
    if (started) save();
    navigate('/mock');
  };

  // Clock warnings (10 and 5 minutes) and "time is up" notices.
  const warned = useRef(new Set<string>());
  useEffect(() => {
    if (state.remaining === null || (stage.kind !== 'reading' && stage.kind !== 'writing')) return;
    for (const at of WARN_AT) {
      const key = `${stage.kind}-${at}`;
      if (state.remaining <= at && state.remaining > at - 60 && !warned.current.has(key)) {
        warned.current.add(key);
        toast.info(`${at / 60} minutes left`, { description: stage.kind === 'reading' ? 'Fill every gap: a sensible guess can still score.' : 'Leave a few minutes to check your Task 2.' });
        play('tick');
      }
    }
  }, [state.remaining, stage.kind]);
  const noticeSeq = state.notice?.seq ?? 0;
  useEffect(() => {
    if (noticeSeq > 0 && state.notice) toast.info(`Time is up for ${SECTION_LABEL[state.notice.section]}`, { description: 'Your answers are saved.' });
  }, [noticeSeq]); // eslint-disable-line react-hooks/exhaustive-deps

  // Finished: record one attempt, log mistakes, clear the saved sitting, go to the result.
  const recorded = useRef(false);
  useEffect(() => {
    if (!finished || recorded.current) return;
    recorded.current = true;
    const score = scoreMock(state, plan, content);
    const store = useProgress.getState();
    const attempt = store.recordAttempt(attemptInput(state, plan, score, test, target));
    store.addMistakes([
      ...sectionMistakes('listening', content.listening, score.results.listening, partOffsets(content.listening.map((s) => s.groups))),
      ...sectionMistakes('reading', content.reading, score.results.reading, partOffsets(content.reading.map((s) => s.groups))),
    ]);
    store.clearInProgress(progressKey(test.id));
    play('complete');
    haptic('success');
    leaving.current = true;
    navigate(resultPath(attempt.id), { replace: true });
  }, [finished, state, plan, content, test, target, navigate]);

  const timer =
    state.remaining === null
      ? null
      : stage.kind === 'listening'
        ? { seconds: state.remaining, total: TIMING.listeningPreview, label: 'Reading time left' }
        : stage.kind === 'check'
          ? { seconds: state.remaining, total: TIMING.listeningCheck, label: 'Checking time left' }
          : { seconds: state.remaining, total: stage.kind === 'reading' ? TIMING.reading : TIMING.writing, label: 'Time left' };

  let body;
  switch (stage.kind) {
    case 'intro':
      body = section ? (
        <SectionIntro
          section={section}
          module={content.module}
          step={plan.sections.length > 1 ? { index: state.index, count: plan.sections.length } : null}
          notice={state.notice}
          resumed={initial !== null && state.index === initial.index}
          onBegin={() => {
            play('tap');
            dispatch({ type: 'begin' });
          }}
          onSkip={section === 'speaking' ? () => dispatch({ type: 'speakingSkip' }) : undefined}
        />
      ) : null;
      break;
    case 'listening':
      body = (
        <ListeningStage
          sets={content.listening}
          state={state}
          part={stage.part}
          step={stage.step}
          tapped={tapped}
          dispatch={dispatch}
          onReady={() => {
            setTapped(true);
            dispatch({ type: 'ready' });
          }}
        />
      );
      break;
    case 'check':
      body = <CheckStage sets={content.listening} state={state} dispatch={dispatch} />;
      break;
    case 'reading':
      body = <ReadingStage sets={content.reading} state={state} general={content.module === 'general'} dispatch={dispatch} />;
      break;
    case 'writing':
      body = <WritingStage task1={content.task1} task2={content.task2} state={state} dispatch={dispatch} />;
      break;
    case 'speaking':
      body = <SpeakingStage part1={part1Questions(content)} card={content.cueCard} state={state} plan={plan} dispatch={dispatch} />;
      break;
    case 'marking':
      body = <MarkingStage state={state} plan={plan} task1Kind={task1Kind(content)} dispatch={dispatch} />;
      break;
    case 'finished':
      body = <Skeleton variant="card" height={320} />;
      break;
  }

  const ownHeading = stage.kind === 'intro' || stage.kind === 'marking';
  return (
    <>
    <SkillScope skill={section ?? 'mock'} className="sticky top-0 z-40">
      <RunnerBar title={title} sections={plan.sections} index={state.index} timer={timer} onLeave={leave} />
    </SkillScope>
    <Page skill={section ?? 'mock'} width={stage.kind === 'reading' || stage.kind === 'check' ? 'wide' : 'default'} title={section ? `${SECTION_LABEL[section]} · ${title}` : title} className="pb-6 pt-5 sm:pt-6 lg:pb-8">
      {ownHeading ? null : <h1 className="sr-only">{section ? `${SECTION_LABEL[section]}, ${title}` : title}</h1>}
      <div key={`${state.index}-${stage.kind}-${stage.kind === 'listening' ? stage.part : ''}`} className="animate-rise">
        {body}
      </div>
    </Page>
    </>
  );
}
