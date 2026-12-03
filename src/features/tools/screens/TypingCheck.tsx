import { useEffect, useMemo, useRef, useState, type ClipboardEvent } from 'react';
import { Keyboard, Play, Timer } from 'lucide-react';
import { Mascot } from '@/graphics/art';
import { useProgress } from '@/store';
import { Badge, Button, Card, Page, PageHeader, TimerPill, cx, useCountdown } from '@/ui';
import { TypingResult } from '../components/typing/TypingResult';
import { COMFORTABLE_WPM, charStates, nextText, typingStats, type TypingStats, type TypingText } from '../logic/typing';
import { TYPING_MODE, TYPING_REF, bestTyping } from '../logic/typingRecord';

const SECONDS = 60;
type Phase = 'ready' | 'running' | 'done';

/** `/tools/typing-check`: a one-minute typing test on an IELTS-style paragraph. */
export function TypingCheck() {
  const [text, setText] = useState<TypingText>(() => nextText(null));
  const [typed, setTyped] = useState('');
  const [phase, setPhase] = useState<Phase>('ready');
  const [result, setResult] = useState<{ stats: TypingStats; isBest: boolean } | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const typedRef = useRef('');
  const passageRef = useRef<HTMLParagraphElement | null>(null);
  // The timer's onDone and a fully typed paragraph can land in the same tick: save the run only once.
  const finishedRef = useRef(false);
  const attempts = useProgress((s) => s.attempts);
  const best = useMemo(() => bestTyping(attempts), [attempts]);

  const finish = (elapsed: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const stats = typingStats(text.text, typedRef.current, Math.max(1, elapsed));
    const previous = bestTyping(useProgress.getState().attempts);
    setResult({ stats, isBest: !previous || stats.wpm > previous.wpm });
    setPhase('done');
    if (stats.typedChars > 0) {
      useProgress.getState().recordAttempt({
        kind: 'writing', refId: TYPING_REF, title: 'Typing check', seconds: Math.round(elapsed), mode: TYPING_MODE,
        detail: { wpm: stats.wpm, accuracy: stats.accuracy, textId: text.id },
      });
    }
  };

  const timer = useCountdown(SECONDS, { onDone: () => finish(SECONDS) });
  const elapsed = SECONDS - timer.seconds;
  const live = typingStats(text.text, typed, Math.max(5, elapsed));
  const states = useMemo(() => charStates(text.text, typed), [text.text, typed]);

  const reset = (next?: TypingText) => {
    if (next) setText(next);
    setTyped('');
    typedRef.current = '';
    finishedRef.current = false;
    setResult(null);
    setPhase('ready');
    timer.reset(SECONDS);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const onType = (value: string) => {
    if (phase === 'done') return;
    const clipped = value.slice(0, text.text.length);
    setTyped(clipped);
    typedRef.current = clipped;
    if (phase === 'ready' && clipped.length > 0) {
      setPhase('running');
      timer.start();
    }
    if (clipped.length >= text.text.length) {
      timer.pause();
      finish(Math.max(1, elapsed));
    }
  };

  // Keep the caret line in view inside the passage box (on phones the box scrolls so the input stays on screen).
  useEffect(() => {
    const box = passageRef.current;
    const caret = box?.querySelector<HTMLElement>('[data-caret]');
    if (!box || !caret || box.scrollHeight <= box.clientHeight) return;
    const top = caret.offsetTop;
    if (top < box.scrollTop + 8 || top > box.scrollTop + box.clientHeight - 48) box.scrollTop = Math.max(0, top - box.clientHeight / 3);
  }, [typed.length]);

  const blockPaste = (event: ClipboardEvent) => event.preventDefault();

  return (
    <Page skill="writing" title="Typing check">
      <PageHeader
        back="/tools"
        backLabel="Tools"
        eyebrow="Typing check"
        eyebrowIcon={Keyboard}
        title="How fast do you type?"
        subtitle={`The test is on a computer now. At ${COMFORTABLE_WPM} words a minute, a 250-word essay takes about 10 minutes to type, leaving 30 to plan and check.`}
        art={<Mascot mood="write" size={160} className="h-auto w-full" />}
      />

      {phase === 'done' && result ? (
        <TypingResult stats={result.stats} best={best} isBest={result.isBest} onAgain={() => reset()} onAnother={() => reset(nextText(text.id))} />
      ) : (
        <Card padding="lg" className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-muted">Type this paragraph</p>
              <h2 className="font-display text-lg font-extrabold tracking-tight text-ink">{text.title}</h2>
            </div>
            <div className="flex items-center gap-2">
              {phase === 'running' ? (
                <>
                  <Badge tone="skill" size="md" className="tabular">{live.wpm} wpm</Badge>
                  <Badge tone={live.accuracy >= 0.95 ? 'good' : 'warn'} size="md" className="tabular">{Math.round(live.accuracy * 100)}%</Badge>
                </>
              ) : null}
              <TimerPill seconds={timer.seconds} total={SECONDS} icon={Timer} label="Time left" />
            </div>
          </div>

          <p ref={passageRef} aria-hidden="true" className="passage relative max-h-[13.5rem] overflow-y-auto overscroll-contain rounded-2xl bg-surface-2 p-4 text-[1.0625rem] leading-8 select-none sm:max-h-none sm:overflow-visible sm:p-5">
            {Array.from(text.text, (ch, i) => {
              const state = states[i];
              const caret = i === typed.length;
              return (
                <span
                  key={i}
                  data-caret={caret ? '' : undefined}
                  className={cx(
                    state === 'correct' && 'text-good-ink',
                    state === 'wrong' && 'rounded-sm bg-bad-soft text-bad-ink underline decoration-bad',
                    state === 'pending' && 'text-muted',
                    caret && 'rounded-sm bg-skill-soft text-ink shadow-[inset_2px_0_0_var(--skill)]',
                  )}
                >
                  {ch}
                </span>
              );
            })}
          </p>
          <p className="sr-only">{text.text}</p>

          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-muted">{phase === 'ready' ? 'Start typing here. The minute starts with your first key.' : 'Keep going. Mistakes stay red, so carry on rather than going back.'}</span>
            <textarea
              ref={inputRef}
              value={typed}
              onChange={(e) => onType(e.target.value)}
              onPaste={blockPaste}
              onDrop={(e) => e.preventDefault()}
              rows={4}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              autoComplete="off"
              className="w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3 text-base leading-relaxed text-ink outline-none transition-shadow focus:border-skill focus:shadow-glow"
            />
          </label>

          {phase === 'ready' ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button icon={Play} onClick={() => inputRef.current?.focus()}>
                Start typing
              </Button>
              <Button variant="ghost" onClick={() => reset(nextText(text.id))}>
                Different paragraph
              </Button>
              {best ? <span className="text-sm text-muted">Your best: {best.wpm} words a minute</span> : null}
            </div>
          ) : (
            <div>
              <Button variant="ghost" size="sm" onClick={() => reset()}>
                Start over
              </Button>
            </div>
          )}
        </Card>
      )}

      <Card tone="soft" padding="md" className="mt-6">
        <p className="font-display text-base font-extrabold text-ink">Good to know</p>
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[0.9375rem] leading-relaxed text-muted">
          <li>The test editor has a word count but no spell-check, so practise typing accurately.</li>
          <li>Use a real keyboard if you can: phone keyboards are slower and add their own corrections.</li>
          <li>Ten minutes of typing practice a day raises speed quickly.</li>
        </ul>
      </Card>
    </Page>
  );
}
