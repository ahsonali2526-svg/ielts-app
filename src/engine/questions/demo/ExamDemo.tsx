import { useMemo, useState } from 'react';
import { ArrowRight, Flag, RotateCcw, Undo2, Wand2 } from 'lucide-react';
import { haptic, play } from '@/lib/sound';
import { useChrome } from '@/shell';
import { Badge, Button, Card, IconButton, Segmented, TimerPill, cx, useIsMobile, useStopwatch } from '@/ui';
import { ExamSplit, type SplitPane } from '../ExamSplit';
import { countAnswered, countQuestions, markSet } from '../mark';
import { PassageView } from '../PassageView';
import { QuestionNav } from '../QuestionNav';
import { QuestionSetView } from '../QuestionSetView';
import type { QuestionMode } from '../types';
import { useAnswers } from '../useAnswers';
import { ResultCard } from './ResultCard';
import { sampleAnswers, type LoadedSet } from './sets';

type Scale = '1' | '1.1' | '1.2';

/** One set in the exam layout: passage and questions side by side, palette and actions underneath. */
export function ExamDemo({ set, initialMode, prefill }: { set: LoadedSet; initialMode: QuestionMode; prefill: boolean }) {
  const mobile = useIsMobile();
  // The app's phone top bar (3.5rem) and tab bar (4rem + safe area) stay on screen in practice mode.
  const { hidden: chromeHidden } = useChrome();
  const stickyTop = chromeHidden ? '0px' : 'calc(3.5rem + env(safe-area-inset-top))';
  const stickyBottom = chromeHidden ? '0px' : 'calc(4rem + max(0.5rem, env(safe-area-inset-bottom)))';
  const { answers, setAnswer, setAnswers } = useAnswers(prefill || initialMode === 'review' ? sampleAnswers(set.groups) : {});
  const [mode, setMode] = useState<QuestionMode>(initialMode);
  const [active, setActive] = useState<number | undefined>(undefined);
  const [jump, setJump] = useState(0);
  const [flagged, setFlagged] = useState<ReadonlySet<number>>(new Set());
  const [quote, setQuote] = useState<string | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [pane, setPane] = useState<SplitPane>('right');
  const [scale, setScale] = useState<Scale>('1');
  const clock = useStopwatch({ autoStart: initialMode === 'answer' });
  const result = useMemo(() => (mode === 'review' ? markSet(set.groups, answers) : undefined), [mode, set.groups, answers]);
  const total = countQuestions(set.groups);
  const done = countAnswered(set.groups, answers);
  const paragraphLabels = set.texts.flatMap((t) => t.paragraphs.flatMap((p) => (p.label ? [p.label] : [])));

  const check = () => {
    setMode('review');
    clock.pause();
    play('complete');
    haptic('success');
    setPane('right');
  };
  const again = () => {
    setAnswers({});
    setMode('answer');
    setQuote(null);
    setFlagged(new Set());
    clock.reset(0);
    clock.start();
  };
  const toggleFlag = () => {
    if (active === undefined) return;
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(active)) next.delete(active);
      else next.add(active);
      return next;
    });
  };
  const showEvidence = (evidence: string) => {
    setQuote(evidence);
    setFlashKey((k) => k + 1);
    setPane('left');
  };

  const passage = <PassageView texts={set.texts} highlightQuote={quote} flashKey={flashKey} fontScale={Number(scale)} highlighting={set.skill === 'reading'} />;
  const questions = (
    <>
      {result ? <ResultCard result={result} bandKind={set.bandKind} /> : null}
      <QuestionSetView
        groups={set.groups}
        answers={answers}
        onChange={setAnswer}
        mode={mode}
        result={result}
        paragraphLabels={paragraphLabels}
        activeQuestion={active}
        jumpKey={jump}
        onActiveQuestion={setActive}
        onShowEvidence={showEvidence}
      />
    </>
  );

  const flaggedActive = active !== undefined && flagged.has(active);
  const actions =
    mode === 'answer' ? (
      <>
        {mobile ? (
          <IconButton label={flaggedActive ? 'Remove flag' : 'Flag this question'} icon={Flag} variant={flaggedActive ? 'soft' : 'outline'} aria-pressed={flaggedActive} disabled={active === undefined} onClick={toggleFlag} />
        ) : (
          <Button variant={flaggedActive ? 'soft' : 'outline'} size="sm" icon={Flag} aria-pressed={flaggedActive} disabled={active === undefined} onClick={toggleFlag}>
            {flaggedActive ? 'Flagged' : 'Flag'}
          </Button>
        )}
        <Button variant="skill" size={mobile ? 'sm' : 'md'} iconRight={ArrowRight} onClick={check}>
          Check
        </Button>
      </>
    ) : (
      <>
        {mobile ? (
          <IconButton label="Edit answers" icon={Undo2} variant="outline" onClick={() => setMode('answer')} />
        ) : (
          <Button variant="outline" size="sm" icon={Undo2} onClick={() => setMode('answer')}>
            Edit answers
          </Button>
        )}
        <Button variant="skill" size={mobile ? 'sm' : 'md'} icon={RotateCcw} onClick={again}>
          {mobile ? 'Again' : 'Try again'}
        </Button>
      </>
    );

  return (
    <div className="space-y-4">
      <Card padding="none" className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-6">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-[0.8125rem] font-semibold text-skill-ink">{set.eyebrow}</p>
          <h2 className="truncate font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{set.title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge tone={mode === 'review' ? 'skill' : 'neutral'} className="tabular">
            {mode === 'review' && result ? `${result.correct} of ${result.total} correct` : `${done} of ${total} answered`}
          </Badge>
          {set.skill === 'reading' ? (
            <Segmented<Scale>
              size="sm"
              label="Text size"
              value={scale}
              onChange={setScale}
              options={[
                { value: '1', label: 'Aa' },
                { value: '1.1', label: 'Aa+' },
                { value: '1.2', label: 'Aa++' },
              ]}
            />
          ) : null}
          <TimerPill seconds={clock.seconds} label="Time spent" size="sm" />
          {mode === 'answer' ? (
            <Button variant="ghost" size="sm" icon={Wand2} onClick={() => setAnswers(sampleAnswers(set.groups))}>
              Fill sample
            </Button>
          ) : null}
        </div>
      </Card>

      <ExamSplit left={passage} right={questions} leftLabel={set.leftLabel} rightLabel="Questions" pane={pane} onPaneChange={setPane} height="min(76dvh, 860px)" stickyTop={stickyTop} />

      <div style={mobile ? { bottom: stickyBottom } : undefined} className={cx(mobile && 'sticky z-30 -mx-4 bg-bg/90 px-4 pb-2 pt-2 backdrop-blur-md sm:-mx-6 sm:px-6')}>
        <Card padding="none" className="flex items-center gap-3 px-3 py-2 sm:gap-4 sm:px-5 sm:py-3">
          <QuestionNav
            groups={set.groups}
            answers={answers}
            result={result}
            flagged={flagged}
            active={active}
            onSelect={(n) => {
              setActive(n);
              setJump((k) => k + 1);
              setPane('right');
            }}
            hideSummary
            className="min-w-0 flex-1"
          />
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        </Card>
      </div>
    </div>
  );
}
