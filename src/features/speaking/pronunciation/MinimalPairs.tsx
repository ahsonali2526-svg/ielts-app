/**
 * Minimal pairs: pick a sound pair, hear one word of a pair and choose which one it was (ten auto-marked rounds with
 * a score), then the listen-and-repeat list and the articulation tip. Without speech the game explains why and the
 * list stays usable.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Ear, Lightbulb, Play, Users } from 'lucide-react';
import { SpeakButton, useSpeak } from '@/engine/audio';
import { play } from '@/lib/sound';
import { Badge, Button, Card, Feedback, ProgressBar, SectionTitle, Select, cx } from '@/ui';
import { pairRounds, type MinimalPairSet } from '../logic/pronunciation';
import { GameEnd, NeedsVoice, ScoreChip } from './parts';
import '../speaking.css';

const ROUNDS = 10;

export function MinimalPairs({ sets, onRound }: { sets: readonly MinimalPairSet[]; onRound: (r: { refId: string; title: string; correct: number; total: number }) => void }) {
  const [setId, setSetId] = useState(sets[0]?.id ?? '');
  const set = sets.find((s) => s.id === setId) ?? sets[0];
  if (!set) return null;
  return (
    <div className="flex flex-col gap-5">
      <Select<string>
        label="Sound pair"
        value={set.id}
        onValueChange={setSetId}
        options={sets.map((s) => ({ value: s.id, label: `${s.sounds[0]} or ${s.sounds[1]}: ${s.title}` }))}
        className="max-w-xl"
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
        <PairGame key={set.id} set={set} onRound={onRound} />
        <aside className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              {set.sounds.map((s) => (
                <span key={s} className="rounded-2xl bg-skill-soft px-3 py-1.5 font-serif text-xl font-semibold text-skill-ink">
                  {s}
                </span>
              ))}
            </div>
            <p className="font-display text-lg font-extrabold leading-snug text-ink">{set.title}</p>
            <p className="flex gap-2 text-[0.9375rem] leading-relaxed text-ink">
              <Lightbulb aria-hidden="true" className="mt-1 size-4 shrink-0 text-warn-ink" />
              <span>{set.tip}</span>
            </p>
            {set.hardFor ? (
              <p className="flex gap-2 text-sm text-muted">
                <Users aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{set.hardFor}</span>
              </p>
            ) : null}
          </Card>
          <RepeatList set={set} />
        </aside>
      </div>
    </div>
  );
}

function PairGame({ set, onRound }: { set: MinimalPairSet; onRound: (r: { refId: string; title: string; correct: number; total: number }) => void }) {
  const { speak, supported, speaking } = useSpeak();
  const [seed, setSeed] = useState(() => Date.now());
  const rounds = useMemo(() => pairRounds(set, ROUNDS, `${set.id}:${seed}`), [set, seed]);
  const [at, setAt] = useState(0);
  const [choice, setChoice] = useState<0 | 1 | null>(null);
  const [correct, setCorrect] = useState(0);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(false);
  const shake = useRef<HTMLDivElement | null>(null);
  const round = rounds[at];
  const finished = at >= rounds.length;

  const hear = async () => {
    if (!round) return;
    const outcome = await speak(round.words[round.answer], { rate: 0.85 });
    setFailed(outcome === 'error' || outcome === 'unsupported');
  };

  useEffect(() => {
    if (finished) onRound({ refId: `pairs-${set.id}`, title: `Minimal pairs: ${set.title}`, correct, total: rounds.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  if (!supported) return <NeedsVoice what="the listening game" />;
  if (finished) {
    return (
      <GameEnd
        correct={correct}
        total={rounds.length}
        onAgain={() => {
          setSeed(Date.now());
          setAt(0);
          setCorrect(0);
          setChoice(null);
        }}
      />
    );
  }
  if (!round) return null;

  const answer = (i: 0 | 1) => {
    if (choice !== null) return;
    setChoice(i);
    if (i === round.answer) {
      setCorrect((n) => n + 1);
      play('correct');
    } else {
      play('wrong');
      shake.current?.classList.remove('c9-sp-shake');
      void shake.current?.offsetWidth;
      shake.current?.classList.add('c9-sp-shake');
    }
  };
  const next = () => {
    setChoice(null);
    setAt((n) => n + 1);
    // Speak the next word straight from the tap (iOS needs a gesture for speech).
    const r = rounds[at + 1];
    if (r) void speak(r.words[r.answer], { rate: 0.85 });
  };

  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-display text-lg font-extrabold text-ink">
          <Ear aria-hidden="true" className="size-5 text-skill" /> Which word do you hear?
        </h3>
        <ScoreChip correct={correct} answered={at + (choice !== null ? 1 : 0)} />
      </div>
      <ProgressBar value={at + (choice !== null ? 1 : 0)} max={rounds.length} aria-label={`Round ${at + 1} of ${rounds.length}`} size="sm" />
      <div className="flex flex-col items-center gap-3 py-2">
        <button
          type="button"
          onClick={() => {
            setStarted(true);
            void hear();
          }}
          aria-label={started ? 'Hear the word again' : 'Play the word'}
          className={cx(
            'relative grid size-24 place-items-center rounded-full bg-linear-to-br from-skill-from to-skill-to text-white shadow-raised transition-transform hover:scale-105 active:scale-95',
          )}
        >
          {speaking ? <span aria-hidden="true" className="absolute inset-0 animate-pulse-ring rounded-full border-4 border-skill" /> : null}
          <Play aria-hidden="true" className="ml-1 size-10" fill="currentColor" />
        </button>
        <p className="text-sm font-semibold text-muted">{started ? 'Tap to hear it again' : 'Tap to hear the word'}</p>
        {failed ? <p className="text-center text-sm text-warn-ink">The word could not be played. Check your volume, or try another browser.</p> : null}
      </div>
      <div ref={shake} className="grid grid-cols-2 gap-3">
        {round.words.map((w, i) => {
          const isAnswer = i === round.answer;
          const picked = choice === i;
          return (
            <button
              key={`${w}-${i}`}
              type="button"
              disabled={choice !== null || !started}
              onClick={() => answer(i as 0 | 1)}
              className={cx(
                'flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 px-3 py-3 font-display text-2xl font-extrabold transition-[transform,background-color,border-color] active:scale-[0.98] disabled:cursor-default',
                choice === null ? 'border-line bg-surface text-ink hover:border-skill hover:bg-skill-soft' : isAnswer ? 'border-good bg-good-soft text-good-ink' : picked ? 'border-bad bg-bad-soft text-bad-ink' : 'border-line bg-surface text-faint',
                !started && 'opacity-60',
              )}
            >
              {w}
              <span className="font-serif text-sm font-semibold opacity-75">{set.sounds[i]}</span>
            </button>
          );
        })}
      </div>
      {choice !== null ? (
        <Feedback
          state={choice === round.answer ? 'correct' : 'wrong'}
          title={choice === round.answer ? 'Correct!' : `It was “${round.words[round.answer]}”`}
          action={
            <Button variant="primary" iconRight={ArrowRight} onClick={next}>
              {at + 1 < rounds.length ? 'Next word' : 'See my score'}
            </Button>
          }
        >
          <span className="inline-flex flex-wrap items-center gap-2">
            Compare them:
            <SpeakButton text={round.words[0]} size="sm" /> {round.words[0]}
            <SpeakButton text={round.words[1]} size="sm" /> {round.words[1]}
          </span>
        </Feedback>
      ) : null}
    </Card>
  );
}

function RepeatList({ set }: { set: MinimalPairSet }) {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle as="h3" title="Listen and repeat" subtitle="Say each pair out loud. Feel the difference in your mouth." className="mb-0" />
      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
        {set.pairs.map(([a, b]) => (
          <li key={`${a}-${b}`} className="flex items-center gap-1.5 rounded-2xl bg-surface-2 px-2 py-1.5">
            <SpeakButton text={a} size="sm" variant="ghost" />
            <span className="min-w-0 flex-1 truncate font-semibold text-ink">{a}</span>
            <Badge size="sm" tone="neutral">or</Badge>
            <span className="min-w-0 flex-1 truncate text-right font-semibold text-ink">{b}</span>
            <SpeakButton text={b} size="sm" variant="ghost" />
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-2">
        {set.sentences.map((s) => (
          <li key={s} className="flex items-start gap-2 text-[0.9375rem] leading-relaxed text-ink">
            <SpeakButton text={s} size="sm" variant="ghost" className="-mt-1 shrink-0" />
            <span>{s}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
