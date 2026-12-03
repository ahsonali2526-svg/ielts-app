/**
 * /games/:gameId: intro (rules, record, options) -> 3-2-1 -> the game -> end card. The frame owns scoring, timing
 * and recording, so every game behaves the same way: one recordAttempt per round, mistakes logged, "Play again".
 */
import { Suspense, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';
import { dayKey } from '@/lib/dates';
import { haptic, play } from '@/lib/sound';
import { uid } from '@/lib/random';
import { useChrome } from '@/shell';
import { useProgress } from '@/store';
import { ErrorState, Page, PageHeader } from '@/ui';
import { DAILY_ID, todaysDaily } from './logic/daily';
import { accuracy, EMPTY_SCORE, scoreHit, scoreMiss, scorePenalty, starsFor, type ScoreState } from './logic/score';
import { gameById, type GameMeta } from './meta';
import { PLAYERS } from './players';
import type { GameApi, GameFinish, GameOptions } from './types';
import { Countdown } from './ui/Countdown';
import { EndScreen, type EndResult } from './ui/EndScreen';
import { GameIntro } from './ui/GameIntro';
import { GameLoading } from './ui/states';

type Phase = 'intro' | 'countdown' | 'play' | 'end';

export function GameScreen() {
  const { gameId } = useParams();
  const meta = gameById(gameId);
  if (!meta) {
    return (
      <Page skill="games" title="Game not found">
        <PageHeader back="/games" backLabel="All games" title="Game not found" />
        <ErrorState title="We could not find that game" message="It may have moved. Pick another from the games page." back="/games" backLabel="All games" />
      </Page>
    );
  }
  return <GameSession key={meta.id} meta={meta} />;
}

function readDeck(): string | undefined {
  try {
    return window.localStorage.getItem('c9.games.deck') ?? undefined;
  } catch {
    return undefined;
  }
}

function GameSession({ meta }: { meta: GameMeta }) {
  const [phase, setPhase] = useState<Phase>('intro');
  const [seed, setSeed] = useState(() => uid(meta.id));
  const [deckId, setDeckIdState] = useState<string | undefined>(readDeck);
  const [score, setScore] = useState<ScoreState>(EMPTY_SCORE);
  const [end, setEnd] = useState<{ result: EndResult; extra?: ReactNode } | null>(null);
  const [practice, setPractice] = useState(false);
  const scoreRef = useRef<ScoreState>(EMPTY_SCORE);
  const startedAt = useRef(0);
  const finished = useRef(false);
  const day = useMemo(() => dayKey(), []);
  const isDaily = meta.id === DAILY_ID;
  const doneToday = useProgress((s) => (isDaily ? todaysDaily(s.attempts, day, dayKey) : undefined));

  useChrome({ hidden: phase === 'countdown' || phase === 'play' });

  const setDeckId = useCallback((id: string) => {
    setDeckIdState(id);
    try {
      window.localStorage.setItem('c9.games.deck', id);
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
  }, []);

  const commit = (next: ScoreState) => {
    scoreRef.current = next;
    setScore(next);
  };

  const start = useCallback(() => {
    finished.current = false;
    scoreRef.current = EMPTY_SCORE;
    setScore(EMPTY_SCORE);
    setEnd(null);
    setPractice(isDaily && doneToday !== undefined);
    setSeed(uid(meta.id));
    setPhase('countdown');
  }, [isDaily, doneToday, meta.id]);

  const begin = useCallback(() => {
    startedAt.current = Date.now();
    setPhase('play');
  }, []);

  const finish = useCallback(
    (r: GameFinish) => {
      if (finished.current) return;
      finished.current = true;
      const s = scoreRef.current;
      const seconds = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
      const acc = r.accuracy ?? accuracy(r.correct, r.total);
      const stars = starsFor(acc);
      const progress = useProgress.getState();
      const before = progress.best[`game/${meta.id}`]?.pct;
      const counts = !practice;
      let xp: number | null = null;
      if (counts && r.total > 0) {
        const attempt = progress.recordAttempt({
          kind: 'game',
          refId: meta.id,
          title: meta.title,
          seconds,
          correct: r.correct,
          total: r.total,
          mode: isDaily ? 'daily' : undefined,
          detail: { ...r.detail, score: s.score, stars, bestCombo: s.bestCombo, accuracy: Math.round(acc * 100) / 100 },
        });
        xp = attempt.xp;
        const review = r.review ?? [];
        if (review.length) {
          progress.addMistakes(
            review.map((m) => ({
              key: `game/${meta.id}#${m.id}`,
              kind: 'game' as const,
              refId: meta.id,
              title: meta.title,
              tag: m.tag,
              prompt: m.prompt,
              given: m.given ?? '',
              expected: m.answer,
              explanation: m.why ?? '',
            })),
          );
        }
      }
      const pct = r.total > 0 ? r.correct / r.total : 0;
      play('complete');
      haptic('success');
      setEnd({
        result: {
          score: s.score,
          stars,
          correct: r.correct,
          total: r.total,
          seconds,
          bestCombo: s.bestCombo,
          accuracy: acc,
          xp,
          newBest: counts && before !== undefined && pct > before,
          review: r.review ?? [],
        },
        extra: r.extra?.({ score: s.score, stars }),
      });
      setPhase('end');
    },
    [isDaily, meta.id, meta.title, practice],
  );

  const api: GameApi = useMemo(
    () => ({
      score,
      hit: (bonus = 0, base?: number) => {
        const next = scoreHit(scoreRef.current, base, bonus);
        commit(next);
        play('correct');
        haptic('success');
        return next.lastGain;
      },
      miss: () => {
        commit(scoreMiss(scoreRef.current));
        play('wrong');
        haptic('error');
      },
      penalty: (points: number) => commit(scorePenalty(scoreRef.current, points)),
      finish,
      quit: () => {
        // Close the round first, so a game timer or a pending "next" step can no longer record it.
        finished.current = true;
        setPhase('intro');
      },
    }),
    [score, finish],
  );

  const options: GameOptions = useMemo(() => ({ deckId, day, practice }), [deckId, day, practice]);
  const Player = PLAYERS[meta.id];

  if (phase === 'intro') {
    return (
      <GameIntro meta={meta} onStart={start} deckId={deckId} onDeck={setDeckId} day={day} doneToday={doneToday} />
    );
  }

  if (phase === 'end' && end) {
    return (
      <Page skill={meta.scope} width="narrow" title={`${meta.title}: result`}>
        <EndScreen meta={meta} result={end.result} practice={practice} onAgain={start} extra={end.extra} />
      </Page>
    );
  }

  return (
    <Page skill={meta.scope} width="narrow" title={meta.title} className="pt-0 sm:pt-0 lg:pt-0">
      <h1 className="sr-only">{meta.title}</h1>
      <Suspense fallback={<GameLoading />}>
        <Player key={seed} api={api} seed={seed} active={phase === 'play'} options={options} />
      </Suspense>
      {phase === 'countdown' ? <Countdown title={meta.title} onDone={begin} /> : null}
    </Page>
  );
}
