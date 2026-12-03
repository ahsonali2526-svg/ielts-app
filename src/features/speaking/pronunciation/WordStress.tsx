/**
 * Word stress: tap the stressed beat of each word (ten auto-marked words), hear the word, then see the big / small
 * beat pattern and the note. Entries with a part of speech carry a noun / verb label, because pairs such as
 * "record" share a spelling but not a stress. Chips are spoken beats, not spelling splits.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, AudioWaveform, Info } from 'lucide-react';
import { SpeakButton } from '@/engine/audio';
import { play } from '@/lib/sound';
import { Badge, Button, Card, Feedback, ProgressBar, Segmented, cx } from '@/ui';
import { isStressCorrect, sharedSpellings, stressPattern, stressRounds, stressedForm, type StressWord } from '../logic/pronunciation';
import { GameEnd, ScoreChip } from './parts';
import '../speaking.css';

const ROUNDS = 10;
type Pool = 'all' | 'pos';

export function WordStress({ words, onRound }: { words: readonly StressWord[]; onRound: (r: { refId: string; title: string; correct: number; total: number }) => void }) {
  const hasPos = words.some((w) => w.pos);
  const [pool, setPool] = useState<Pool>('all');
  const [seed, setSeed] = useState(() => Date.now());
  const shared = useMemo(() => sharedSpellings(words), [words]);
  const list = useMemo(() => stressRounds(words, ROUNDS, seed, pool === 'pos'), [words, seed, pool]);
  const [at, setAt] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const shake = useRef<HTMLDivElement | null>(null);
  const word = list[at];
  const finished = list.length > 0 && at >= list.length;

  useEffect(() => {
    if (finished) onRound({ refId: `stress-${pool}`, title: pool === 'pos' ? 'Word stress: noun and verb pairs' : 'Word stress', correct, total: list.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const restart = (nextPool: Pool = pool) => {
    setPool(nextPool);
    setSeed(Date.now());
    setAt(0);
    setChoice(null);
    setCorrect(0);
  };

  const answer = (i: number) => {
    if (!word || choice !== null) return;
    setChoice(i);
    if (isStressCorrect(word, i)) {
      setCorrect((n) => n + 1);
      play('correct');
    } else {
      play('wrong');
      shake.current?.classList.remove('c9-sp-shake');
      void shake.current?.offsetWidth;
      shake.current?.classList.add('c9-sp-shake');
    }
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {hasPos ? (
          <Segmented<Pool>
            label="Words to practise"
            value={pool}
            onChange={(p) => restart(p)}
            options={[
              { value: 'all', label: 'All words' },
              { value: 'pos', label: 'Noun or verb?' },
            ]}
          />
        ) : (
          <span />
        )}
        <ScoreChip correct={correct} answered={Math.min(list.length, at + (choice !== null ? 1 : 0))} />
      </div>
      {finished ? (
        <GameEnd correct={correct} total={list.length} onAgain={() => restart()} />
      ) : word ? (
        <Card className="flex flex-col gap-5">
          <ProgressBar value={at + (choice !== null ? 1 : 0)} max={list.length} size="sm" aria-label={`Word ${at + 1} of ${list.length}`} />
          <div className="flex flex-col items-center gap-2 text-center">
            <p className="flex items-center gap-2 text-sm font-bold text-muted">
              <AudioWaveform aria-hidden="true" className="size-4 text-skill" /> Tap the beat that is said loudest and longest
            </p>
            <div className="flex items-center gap-3">
              <p className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">{word.word}</p>
              <SpeakButton text={word.word} label={`Hear “${word.word}”`} variant="solid" />
            </div>
            {word.pos ? (
              <Badge tone={shared.has(word.word.toLowerCase()) ? 'warn' : 'neutral'}>as a {word.pos}</Badge>
            ) : null}
          </div>
          <div ref={shake} role="group" aria-label="Spoken beats" className="flex flex-wrap justify-center gap-2.5">
            {word.syllables.map((s, i) => {
              const isAnswer = i === word.stress;
              return (
                <button
                  key={`${s}-${i}`}
                  type="button"
                  disabled={choice !== null}
                  onClick={() => answer(i)}
                  className={cx(
                    'min-h-14 min-w-16 rounded-2xl border-2 px-4 font-display text-xl font-extrabold transition-[transform,background-color,border-color] active:scale-95 disabled:cursor-default',
                    choice === null ? 'border-line bg-surface text-ink hover:-translate-y-0.5 hover:border-skill hover:bg-skill-soft' : isAnswer ? 'border-good bg-good-soft text-good-ink' : choice === i ? 'border-bad bg-bad-soft text-bad-ink' : 'border-line bg-surface-2 text-faint',
                  )}
                >
                  {choice !== null && isAnswer ? s.toUpperCase() : s}
                </button>
              );
            })}
          </div>
          {choice !== null ? (
            <Feedback
              state={isStressCorrect(word, choice) ? 'correct' : 'wrong'}
              title={isStressCorrect(word, choice) ? 'Correct!' : `The stress is on “${word.syllables[word.stress] ?? ''}”`}
              action={
                <Button variant="primary" iconRight={ArrowRight} onClick={() => { setChoice(null); setAt((n) => n + 1); }}>
                  {at + 1 < list.length ? 'Next word' : 'See my score'}
                </Button>
              }
            >
              <span className="flex flex-col gap-2">
                <span className="flex items-center gap-3">
                  <BeatPattern word={word} />
                  <span className="font-display font-extrabold tracking-wide">{stressedForm(word)}</span>
                </span>
                {word.note ? <span>{word.note}</span> : null}
              </span>
            </Feedback>
          ) : (
            <p className="flex items-center justify-center gap-1.5 text-center text-sm text-muted">
              <Info aria-hidden="true" className="size-4" /> Each chip is one spoken beat, so it may not match the spelling.
            </p>
          )}
        </Card>
      ) : null}
    </div>
  );
}

/** Big dot for the stressed beat, small dots for the rest. */
export function BeatPattern({ word }: { word: Pick<StressWord, 'syllables' | 'stress'> }) {
  return (
    <span aria-hidden="true" className="inline-flex items-center gap-1.5">
      {stressPattern(word).map((big, i) => (
        <span key={i} className={cx('rounded-full bg-current', big ? 'size-4' : 'size-2 opacity-60')} />
      ))}
    </span>
  );
}
