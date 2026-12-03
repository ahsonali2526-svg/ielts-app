/** Spelling Bee: hear a tricky word and type it. Three lives; fifteen words at most. Works without speech too. */
import { ArrowRight, Check, Snail, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useContent } from '@/content';
import { useSpeak } from '@/engine/audio';
import { Badge, Button, Card, Feedback, Input, cx } from '@/ui';
import { loadSpellingItems } from '../content';
import { checkSpelling, letterMarks, spellingRounds, type SpellingRound } from '../logic/rounds';
import { speedBonus } from '../logic/score';
import type { GameProps, ReviewItem } from '../types';
import { GameHud, Lives, RoundPill } from '../ui/Hud';
import { GameEmpty, GameError, GameLoading } from '../ui/states';

const LIVES = 3;
const WORDS = 15;

export function SpellingBee({ api, seed, active }: GameProps) {
  const { data, loading, error } = useContent(() => loadSpellingItems(), []);
  const rounds = useMemo(() => spellingRounds(data ?? [], WORDS, seed), [data, seed]);
  if (loading) return <GameLoading tiles={2} />;
  if (error) return <GameError error={error} />;
  if (rounds.length < 3) return <GameEmpty what="the spelling list" />;
  return <Bee api={api} active={active} rounds={rounds} />;
}

function Bee({ api, active, rounds }: Pick<GameProps, 'api' | 'active'> & { rounds: SpellingRound[] }) {
  const { speak, supported, speaking } = useSpeak();
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<'right' | 'wrong' | null>(null);
  const [lives, setLives] = useState(LIVES);
  const input = useRef<HTMLInputElement>(null);
  const next = useRef<HTMLElement>(null);
  const shownAt = useRef(Date.now());
  const tally = useRef({ correct: 0, total: 0, review: [] as ReviewItem[] });
  const round = rounds[index];

  const say = useCallback(
    (slow = false) => {
      if (round && supported) void speak(round.word, slow ? { rate: 0.7 } : undefined).catch(() => undefined);
    },
    [round, speak, supported],
  );

  // Read each new word out once the round is live (a game start is a user gesture, so speech is allowed).
  useEffect(() => {
    if (!active || !round) return;
    shownAt.current = Date.now();
    say();
    input.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, index]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!active || !round || result || !typed.trim()) return;
    const t = tally.current;
    t.total += 1;
    if (checkSpelling(typed, round.word)) {
      t.correct += 1;
      setResult('right');
      api.hit(speedBonus(Date.now() - shownAt.current, { fast: 4000, slow: 12000, max: 50 }));
    } else {
      setResult('wrong');
      setLives((l) => l - 1);
      api.miss();
      t.review.push({ id: round.id, prompt: round.definition, answer: round.word, given: typed.trim(), why: round.tip, tag: 'spelling' });
    }
    window.setTimeout(() => next.current?.focus({ preventScroll: true }), 30);
  };

  const advance = () => {
    const t = tally.current;
    const out = result === 'wrong' && lives <= 0;
    if (out || index + 1 >= rounds.length) {
      api.finish({ correct: t.correct, total: t.total, review: t.review, detail: { livesLeft: Math.max(0, lives) } });
      return;
    }
    setTyped('');
    setResult(null);
    setIndex((n) => n + 1);
  };

  if (!round) return null;
  return (
    <div>
      <GameHud score={api.score} onQuit={api.quit} progress={index / rounds.length}>
        <RoundPill current={index + 1} total={rounds.length} />
        <Lives left={lives} max={LIVES} />
      </GameHud>

      <Card padding="lg" className="flex flex-col items-center gap-5 text-center">
        {supported ? (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => say()}
              className={cx(
                'relative grid size-24 place-items-center rounded-full bg-linear-to-br from-skill-from to-skill-to text-white shadow-glow transition-transform active:scale-95',
              )}
              aria-label="Hear the word"
            >
              {speaking ? <span className="absolute inset-0 animate-pulse-ring rounded-full bg-skill/40" aria-hidden="true" /> : null}
              <Volume2 className="relative size-10" aria-hidden="true" />
            </button>
            <Button variant="soft" size="sm" icon={Snail} onClick={() => say(true)}>Slower</Button>
          </div>
        ) : (
          <Badge tone="info">Sound is not available here, so use the clue</Badge>
        )}
        <div className="flex max-w-prose flex-col gap-2">
          <p className="text-sm font-semibold text-skill-ink">Meaning</p>
          <p className="text-lg text-ink">{round.definition}</p>
          <p className="text-muted italic">“{round.clue}”</p>
        </div>
        <p className="text-sm text-muted">{round.word.length} letters{round.word.includes(' ') ? ' (with a space)' : ''}</p>

        <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-3 sm:flex-row">
          <Input
            ref={input}
            aria-label="Type the word"
            placeholder="Type the word"
            value={typed}
            onValueChange={setTyped}
            disabled={!!result || !active}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            size="lg"
            className="flex-1"
            inputClassName="text-center font-display text-xl font-bold tracking-wide"
          />
          {!result ? (
            <Button type="submit" size="lg" variant="skill" icon={Check} disabled={!typed.trim() || !active}>
              Check
            </Button>
          ) : null}
        </form>

        {result ? (
          <div className="flex w-full max-w-md flex-col gap-3">
            {result === 'right' ? (
              <Feedback state="correct" title="Spot on!">{round.tip ?? `“${round.word}” is right.`}</Feedback>
            ) : (
              <Feedback state="wrong" title={lives <= 0 ? 'Out of lives' : 'Not quite'}>
                <span className="sr-only">The spelling is {round.word}.</span>
                <span className="mb-1 flex flex-wrap justify-center gap-0.5 font-display text-xl font-extrabold tracking-wide" aria-hidden="true">
                  {letterMarks(typed, round.word).map((m, i) => (
                    <span key={i} className={m.ok ? 'text-good-ink' : 'rounded bg-bad-soft px-0.5 text-bad-ink underline'}>
                      {m.char === ' ' ? ' ' : m.char}
                    </span>
                  ))}
                </span>
                {round.tip ? <span className="block">{round.tip}</span> : null}
              </Feedback>
            )}
            <Button ref={next} size="lg" full variant="skill" iconRight={ArrowRight} onClick={advance}>
              {(result === 'wrong' && lives <= 0) || index + 1 >= rounds.length ? 'See my score' : 'Next word'}
            </Button>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
