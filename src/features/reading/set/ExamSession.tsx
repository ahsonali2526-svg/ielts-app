import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Flag, Highlighter, Send } from 'lucide-react';
import type { ReadingEntry, ReadingSet } from '@/content';
import { manifest } from '@/content';
import {
  countAnswered, countQuestions, ExamSplit, firstUnanswered, markSet, PassageView, QuestionNav, questionNumbers, QuestionSetView, useAnswers, type SplitPane,
} from '@/engine/questions';
import { useBackHandler } from '@/lib/backStack';
import { haptic, play } from '@/lib/sound';
import { useChrome } from '@/shell';
import { useProgress } from '@/store';
import { Button, Card, IconButton, Page, PageHeader, cx, toast, useConfirm, useIsMobile, useStopwatch } from '@/ui';
import { eyebrowFor, nextSetId, progressKey, TIMED_SECONDS } from '../logic';
import { buildMistakes } from '../mistakes';
import { clearSession, loadSession, loadTextSize, saveTextSize, type ReadMode, type TextSize } from '../session';
import { Glossary } from './Glossary';
import { ResultSummary, type Outcome } from './ResultSummary';
import { TestBar } from './TestBar';
import { useAutosave } from './useAutosave';

interface ExamSessionProps {
  set: ReadingSet;
  entry: ReadingEntry;
  mode: ReadMode;
  resume: boolean;
  onRetry: () => void;
}

const WARN_AT = 5 * 60;

/**
 * Steps two and three of a passage, kept in one component so the learner's highlights survive into the review:
 * the exam split while reading (chrome hidden), then the marked review with "Show in text".
 */
export function ExamSession({ set, entry, mode, resume, onRetry }: ExamSessionProps) {
  const key = progressKey(set.id);
  const navigate = useNavigate();
  const mobile = useIsMobile();
  const confirm = useConfirm();
  const [initial] = useState(() => {
    const saved = resume ? useProgress.getState().inProgress[key] : undefined;
    return { answers: saved?.answers ?? {}, elapsed: saved?.elapsed ?? 0, flagged: resume ? (loadSession(set.id)?.flagged ?? []) : [] };
  });
  const { answers, setAnswer } = useAnswers(initial.answers);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const reviewing = outcome !== null;
  const { hidden: chromeHidden } = useChrome({ hidden: !reviewing });
  const clock = useStopwatch({ autoStart: true, initialSeconds: initial.elapsed });
  const [flagged, setFlagged] = useState<ReadonlySet<number>>(() => new Set(initial.flagged));
  const [active, setActive] = useState<number | undefined>(() => firstUnanswered(set.groups, initial.answers) ?? questionNumbers(set.groups)[0]);
  const [jump, setJump] = useState(0);
  const [pane, setPane] = useState<SplitPane>('left');
  const [quote, setQuote] = useState<string | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [textSize, setTextSize] = useState<TextSize>(loadTextSize);
  const best = useProgress((s) => s.best);
  const inProgress = useProgress((s) => s.inProgress);

  const timed = mode === 'timed';
  const remaining = Math.max(0, TIMED_SECONDS - clock.seconds);
  const total = countQuestions(set.groups);
  const answered = countAnswered(set.groups, answers);
  const paragraphLabels = useMemo(() => set.texts.flatMap((t) => t.paragraphs.flatMap((p) => (p.label ? [p.label] : []))), [set.texts]);
  const nextId = useMemo(() => (reviewing ? nextSetId(manifest.reading, set.id, { best, inProgress }) : null), [reviewing, set.id, best, inProgress]);
  const autosave = useAutosave({ progressKey: key, setId: set.id, enabled: !reviewing, answers, seconds: clock.seconds, mode, flagged });

  // Marks once only: the time-up effect can fire while the submit dialog is open, and that dialog then resolves with
  // the old render's `finish`, whose `reviewing` is still false.
  const finished = useRef(false);
  const finish = useCallback(() => {
    if (reviewing || finished.current) return;
    finished.current = true;
    autosave.stop();
    clock.pause();
    const seconds = timed ? Math.min(clock.seconds, TIMED_SECONDS) : clock.seconds;
    const result = markSet(set.groups, answers);
    const store = useProgress.getState();
    // Questions logged as mistakes on an earlier run that are right this time.
    const fixed = store.mistakes.filter((m) => m.kind === 'reading' && m.refId === set.id && !m.resolved && result.items[Number(m.key.split('/').pop())]?.ok);
    const mistakes = buildMistakes(set, result);
    const byType = Object.fromEntries(Object.entries(result.byType).map(([type, t]) => [type, [t.correct, t.total]]));
    const attempt = store.recordAttempt({
      kind: 'reading', refId: set.id, title: set.title, seconds, correct: result.correct, total: result.total, mode,
      detail: { module: entry.module, words: entry.words, unanswered: total - answered, byType },
    });
    store.addMistakes(mistakes);
    for (const m of fixed) store.resolveMistake(m.key);
    clearSession(set.id);
    play('complete');
    haptic('success');
    setQuote(null);
    setPane('right');
    setOutcome({ result, seconds, xp: attempt.xp, logged: mistakes.length, fixed: fixed.length });
  }, [reviewing, autosave, clock, timed, set, answers, mode, entry.module, entry.words, total, answered]);

  // Open the review at the score header. Wait a frame: the review panes mount and may scroll themselves first.
  useEffect(() => {
    if (!reviewing) return;
    const frame = window.requestAnimationFrame(() => {
      try {
        window.scrollTo({ top: 0 });
      } catch {
        /* scrolling is a nicety */
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [reviewing]);

  // The latest `finish` for the clock effect, which must not re-run on every answer.
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);
  const warned = useRef(false);
  useEffect(() => {
    if (!timed || reviewing) return;
    if (remaining === 0) {
      toast.info('Time is up', { description: 'Your answers have been marked.' });
      finishRef.current();
    } else if (remaining <= WARN_AT && !warned.current) {
      warned.current = true;
      toast.info(`${Math.ceil(remaining / 60)} minutes left`, { description: 'Fill every gap: a sensible guess can still score.' });
    }
  }, [timed, reviewing, remaining]);

  const jumpTo = (n: number) => {
    setActive(n);
    setJump((k) => k + 1);
    setPane('right');
  };

  const submit = async () => {
    const missing = total - answered;
    if (missing > 0 || flagged.size > 0) {
      const ok = await confirm({
        title: missing ? `${missing === 1 ? 'One question has' : `${missing} questions have`} no answer` : `You flagged ${flagged.size === 1 ? 'one question' : `${flagged.size} questions`}`,
        message: missing
          ? `A blank always scores zero, so a sensible guess is worth it.${flagged.size ? ` You also flagged ${flagged.size} to check.` : ''}`
          : 'Have another look before you finish, or submit now.',
        confirmLabel: missing ? 'Submit anyway' : 'Submit now',
        cancelLabel: 'Keep reading',
        icon: Flag,
        skill: 'reading',
      });
      if (finished.current) return;
      if (!ok) {
        const target = firstUnanswered(set.groups, answers) ?? [...flagged].sort((a, b) => a - b)[0];
        if (target !== undefined) jumpTo(target);
        return;
      }
    }
    finish();
  };

  const leave = () => {
    autosave.save();
    if (answered > 0) toast.success('Saved for later', { description: 'Pick up where you left off any time.' });
    navigate('/reading');
  };
  // The phone's Back button leaves the way the Leave button does: answers saved first, then the Reading hub.
  useBackHandler(() => leave(), !reviewing);

  const toggleFlag = () => {
    if (active === undefined) return;
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(active)) next.delete(active);
      else next.add(active);
      return next;
    });
    haptic('tap');
  };

  const changeSize = (size: TextSize) => {
    setTextSize(size);
    saveTextSize(size);
  };

  const showEvidence = (evidence: string) => {
    setQuote(evidence);
    setFlashKey((k) => k + 1);
    setPane('left');
  };

  const leftLabel = set.texts.length > 1 ? 'Texts' : 'Passage';
  const stickyTop = chromeHidden ? '3.75rem' : 'calc(3.5rem + var(--sa-top))';
  const flaggedActive = active !== undefined && flagged.has(active);

  const passage = (
    <>
      <PassageView texts={set.texts} highlightQuote={quote} flashKey={flashKey} fontScale={textSize} />
      <Glossary terms={set.glossary ?? []} />
    </>
  );
  const questions = (
    <>
      {reviewing ? (
        <p className="mb-4 flex items-center gap-2 px-1 text-[0.9375rem] text-muted">
          <Highlighter aria-hidden="true" className="size-4 shrink-0 text-skill-ink" />
          Press Show in text to see where each answer is.
        </p>
      ) : null}
      <QuestionSetView
        groups={set.groups}
        answers={answers}
        onChange={setAnswer}
        mode={reviewing ? 'review' : 'answer'}
        result={outcome?.result}
        paragraphLabels={paragraphLabels}
        activeQuestion={active}
        jumpKey={jump}
        onActiveQuestion={setActive}
        onShowEvidence={showEvidence}
        disabled={!reviewing && timed && remaining === 0}
      />
    </>
  );

  const actions = reviewing ? null : (
    <>
      {mobile ? (
        <IconButton label={flaggedActive ? `Remove flag from ${active}` : `Flag question ${active ?? ''}`} icon={Flag} variant={flaggedActive ? 'soft' : 'outline'} aria-pressed={flaggedActive} disabled={active === undefined} onClick={toggleFlag} />
      ) : (
        <Button variant={flaggedActive ? 'soft' : 'outline'} size="sm" icon={Flag} aria-pressed={flaggedActive} disabled={active === undefined} onClick={toggleFlag} className="tabular">
          {flaggedActive ? `Flagged ${active}` : `Flag ${active ?? ''}`}
        </Button>
      )}
      <Button size={mobile ? 'sm' : 'md'} icon={Send} onClick={() => void submit()}>
        Submit
      </Button>
    </>
  );

  return (
    <Page skill="reading" width="wide" title={set.title} className={cx(!reviewing && 'pb-0 pt-0 sm:pt-0 lg:pb-5 lg:pt-5')}>
      {reviewing && outcome ? (
        <>
          <PageHeader back="/reading" backLabel="All passages" eyebrow={eyebrowFor(entry)} title={set.title} className="mb-5 sm:mb-6" />
          <ResultSummary outcome={outcome} module={entry.module} mode={mode} nextId={nextId} onRetry={onRetry} />
          <h2 className="mb-3 mt-8 font-display text-xl font-extrabold tracking-tight text-ink">Review your answers</h2>
        </>
      ) : (
        <TestBar
          mobile={mobile}
          eyebrow={eyebrowFor(entry)}
          title={set.title}
          mode={mode}
          seconds={timed ? remaining : clock.seconds}
          answered={answered}
          total={total}
          textSize={textSize}
          onTextSize={changeSize}
          onLeave={leave}
        />
      )}

      <ExamSplit
        left={passage}
        right={questions}
        leftLabel={leftLabel}
        rightLabel="Questions"
        pane={pane}
        onPaneChange={setPane}
        height={reviewing ? 'calc(100dvh - 10rem)' : 'calc(100dvh - 12.5rem)'}
        stickyTop={stickyTop}
        className={cx(mobile && !reviewing && 'pt-1')}
      />

      <div
        style={mobile ? { bottom: chromeHidden ? 0 : 'calc(4rem + max(0.5rem, var(--sa-bottom)))' } : undefined}
        className={cx('mt-4', mobile && 'sticky z-30 -mx-4 bg-bg/95 px-4 pt-2 backdrop-blur-md sm:-mx-6 sm:px-6', mobile && (chromeHidden ? 'pb-safe' : 'pb-2'))}
      >
        <Card padding="none" className="flex items-center gap-3 px-3 py-2 sm:gap-4 sm:px-5 sm:py-3">
          <QuestionNav groups={set.groups} answers={answers} result={outcome?.result} flagged={flagged} active={active} onSelect={jumpTo} hideSummary className="min-w-0 flex-1" />
          {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
        </Card>
      </div>
    </Page>
  );
}
