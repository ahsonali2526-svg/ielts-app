/**
 * The test itself. Desktop: questions on the left, a sticky rail on the right with the player and the answer panel
 * (progress, question palette, timer, Submit). Phone: the player on top, a slim sticky bar that keeps the recording
 * in reach once it scrolls away, and the palette with Submit pinned to the bottom.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { ListeningSet } from '@/content';
import { ScriptPlayer, type ScriptPlayerHandle } from '@/engine/audio';
import { countAnswered, countQuestions, QuestionSetView } from '@/engine/questions';
import { useChrome } from '@/shell';
import { Feedback, cx, useConfirm } from '@/ui';
import { AnswerPanel, MobileAnswerBar } from './AnswerPanel';
import { MiniPlayerBar } from './MiniPlayerBar';
import { ReadingTimeCard } from './ReadingTimeCard';
import type { SetSession } from './useSetSession';
import type { VoiceStatus } from './useVoiceStatus';

export interface TestStageProps {
  set: ListeningSet;
  session: SetSession;
  voice: VoiceStatus;
}

export function TestStage({ set, session, voice }: TestStageProps) {
  const { hidden: chromeHidden } = useChrome();
  const confirm = useConfirm();
  const player = useRef<ScriptPlayerHandle>(null);
  const playerBox = useRef<HTMLDivElement>(null);
  const [turn, setTurn] = useState<number | null>(null);
  const [active, setActive] = useState<number | undefined>(undefined);
  const [jump, setJump] = useState(0);
  const playerVisible = useInView(playerBox);
  const total = countQuestions(set.groups);
  const answered = countAnswered(set.groups, session.answers);
  const exam = session.mode === 'exam';
  const reading = session.phase === 'reading';

  const submit = async () => {
    const blanks = total - answered;
    const stillPlaying = exam && !session.audioEnded && !session.usedTranscript;
    if (stillPlaying || blanks > 0) {
      const ok = await confirm({
        title: stillPlaying ? 'Finish before the recording ends?' : `Submit with ${blanks} left blank?`,
        message: stillPlaying
          ? 'In the real test you would keep listening to the end. Your answers so far will be marked.'
          : 'A blank answer always scores zero, so a guess is worth a try.',
        confirmLabel: 'Submit now',
        cancelLabel: 'Keep going',
      });
      if (!ok) return;
    }
    session.submit();
  };

  const select = (n: number) => {
    setActive(n);
    setJump((k) => k + 1);
  };

  const stickyTop = chromeHidden ? 'top-0' : 'top-[calc(3.5rem+env(safe-area-inset-top))]';

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6">
      <div className={cx('flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1 lg:sticky lg:top-6', session.usedTranscript && 'lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:overscroll-contain lg:pb-1')}>
        <div ref={playerBox} className="scroll-mt-20">
          {reading ? (
            <ReadingTimeCard seconds={session.readingLeft} questions={total} onSkip={session.skipReading} />
          ) : (
            <ScriptPlayer
              ref={player}
              scenario={set.scenario}
              speakers={set.speakers}
              script={set.script}
              mode={session.mode}
              title={exam ? 'Recording' : set.title}
              autoStart={voice === 'ready' || voice === 'checking'}
              onTurn={setTurn}
              onEnded={session.onAudioEnded}
              onFallback={session.onTranscriptFallback}
            />
          )}
        </div>
        <AnswerPanel session={session} groups={set.groups} active={active} onSelect={select} onSubmit={() => void submit()} className="hidden lg:flex" />
      </div>

      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <MiniPlayerBar
          show={!playerVisible}
          className={cx('lg:hidden', stickyTop)}
          reading={reading}
          readingLeft={session.readingLeft}
          turn={turn}
          turns={set.script.length}
          mode={session.mode}
          ended={session.audioEnded}
          transcript={session.usedTranscript}
          onPause={() => player.current?.pause()}
          onReplay={() => (turn !== null ? player.current?.playFrom(turn) : undefined)}
          onShowPlayer={() => playerBox.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
        />
        {session.audioEnded && !exam ? (
          <Feedback state="info" title="That is the end of the recording" className="mb-4">
            Check your spelling, then press Submit to see your score.
          </Feedback>
        ) : null}
        <QuestionSetView
          groups={set.groups}
          answers={session.answers}
          onChange={session.setAnswer}
          mode="answer"
          tips={!exam}
          activeQuestion={active}
          jumpKey={jump}
          onActiveQuestion={setActive}
        />
      </div>

      <MobileAnswerBar session={session} groups={set.groups} active={active} onSelect={select} onSubmit={() => void submit()} chromeHidden={chromeHidden} />
    </div>
  );
}

/** True while the element is on screen (always true where IntersectionObserver is missing). */
function useInView(ref: RefObject<HTMLElement | null>): boolean {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    let observer: IntersectionObserver | null = null;
    try {
      // The phone top bar covers the first 56px, so the player counts as gone a little before it leaves the screen.
      observer = new IntersectionObserver((entries) => setVisible(entries.some((e) => e.isIntersecting)), { rootMargin: '-72px 0px 0px 0px', threshold: 0 });
      observer.observe(el);
    } catch {
      return undefined;
    }
    return () => observer?.disconnect();
  }, [ref]);
  return visible;
}
