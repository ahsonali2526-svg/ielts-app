/**
 * The typed spelling bee: hear the word (the definition is always there as a clue, the example sentence on
 * request), type it, check at once, see exactly which letters differ and the tip. A round is ten words.
 */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Eye, Snail, Volume2, X } from 'lucide-react';
import type { SpellingItem } from '@/content';
import { useSpeak } from '@/engine/audio';
import { haptic, play } from '@/lib/sound';
import { useChrome } from '@/shell';
import { Badge, Button, Feedback, IconButton, Input, ProgressBar, cx, useReducedMotion } from '@/ui';
import { checkSpelling, hideWord, type SpellingCheck } from '../logic/spelling';
import { LetterDiff } from './LetterDiff';

export interface SpellResult {
  item: SpellingItem;
  given: string;
  ok: boolean;
}

interface SpellingBeeProps {
  items: readonly SpellingItem[];
  onFinish: (results: SpellResult[], seconds: number) => void;
  onExit: () => void;
}

export function SpellingBee({ items, onFinish, onExit }: SpellingBeeProps) {
  useChrome({ hidden: true });
  const reduce = useReducedMotion();
  const { speak, supported } = useSpeak();
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState('');
  const [check, setCheck] = useState<SpellingCheck | null>(null);
  const [showSentence, setShowSentence] = useState(false);
  const [results, setResults] = useState<SpellResult[]>([]);
  const [shake, setShake] = useState(0);
  const started = useRef(Date.now());
  const input = useRef<HTMLInputElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const item = items[index];

  // Say each new word once (the Start tap primed speech for iOS).
  useEffect(() => {
    if (item && supported) void speak(item.word);
    input.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    if (check) next.current?.focus();
  }, [check]);

  if (!item) return null;
  const sentence = hideWord(item.example, item.word);
  const score = results.filter((r) => r.ok).length;

  const submit = () => {
    if (check) return;
    const result = checkSpelling(value, item.word);
    if (result.empty) {
      setShake((n) => n + 1);
      return;
    }
    setCheck(result);
    play(result.ok ? 'correct' : 'wrong');
    haptic(result.ok ? 'success' : 'error');
    setResults((r) => [...r, { item, given: value.trim(), ok: result.ok }]);
  };

  const advance = () => {
    if (index + 1 >= items.length) {
      onFinish(results, Math.max(1, Math.round((Date.now() - started.current) / 1000)));
      return;
    }
    setIndex((i) => i + 1);
    setValue('');
    setCheck(null);
    setShowSentence(false);
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 pb-8 pt-3 sm:px-6 sm:pt-6">
      <header className="flex items-center gap-3">
        <IconButton label="Close" icon={X} variant="ghost" onClick={onExit} />
        <ProgressBar value={index + (check ? 1 : 0)} max={items.length} size="md" glow className="flex-1" aria-label={`Word ${index + 1} of ${items.length}`} />
        <Badge tone="good" size="md" className="tabular">{score} right</Badge>
      </header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={item.id}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12 }}
          transition={{ duration: 0.22 }}
          className="flex flex-1 flex-col pt-8"
        >
          <p className="text-center text-[0.875rem] font-bold uppercase tracking-wider text-skill-ink">Word {index + 1} of {items.length}</p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void speak(item.word)}
              disabled={!supported}
              aria-label="Hear the word"
              className="relative grid size-24 place-items-center rounded-full bg-linear-to-br from-skill-from to-skill-to text-white shadow-glow transition-transform active:scale-95 disabled:opacity-50 sm:size-28"
            >
              <span aria-hidden="true" className="absolute inset-0 animate-pulse-ring rounded-full bg-skill/30" />
              <Volume2 aria-hidden="true" className="relative size-10 sm:size-12" />
            </button>
            <IconButton label="Say it slowly" icon={Snail} variant="soft" round disabled={!supported} onClick={() => void speak(item.word, { rate: 0.65 })} />
          </div>
          {!supported ? <p className="mt-3 text-center text-[0.9375rem] text-muted">Read aloud is not available here, so use the clue below.</p> : null}

          <div className="mt-6 rounded-3xl border border-line bg-surface p-4 text-center shadow-card sm:p-5">
            <p className="text-[0.75rem] font-bold uppercase tracking-wider text-faint">Clue</p>
            <p className="mt-1 text-pretty text-[1.0625rem] leading-relaxed text-ink">{item.definition}</p>
            {sentence ? (
              showSentence || check ? (
                <p className="mt-3 font-serif text-[1.0625rem] italic leading-relaxed text-muted">“{sentence}”</p>
              ) : (
                <Button variant="ghost" size="sm" icon={Eye} className="mt-2" onClick={() => setShowSentence(true)}>Show it in a sentence</Button>
              )
            ) : null}
          </div>

          <form
            className="mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (check) advance();
              else submit();
            }}
          >
            <motion.div key={shake} animate={shake && !reduce ? { x: [0, -8, 8, -5, 5, 0] } : undefined} transition={{ duration: 0.35 }}>
              <Input
                ref={input}
                size="lg"
                aria-label="Type the word"
                placeholder="Type what you hear"
                value={value}
                onValueChange={setValue}
                readOnly={check !== null}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                inputClassName={cx('text-center font-display text-xl font-bold tracking-wide', check && (check.ok ? 'text-good-ink' : 'text-bad-ink'))}
              />
            </motion.div>

            {check ? (
              <div className="mt-4 space-y-3">
                <Feedback state={check.ok ? 'correct' : 'wrong'} title={check.ok ? pickPraise(index) : check.close ? 'So close!' : 'Not quite'}>
                  {check.ok ? <>“{item.word}” is spelt exactly right.</> : <LetterDiff given={value} word={item.word} />}
                </Feedback>
                {item.tip ? <p className="rounded-2xl bg-surface-2 p-3.5 text-[0.9375rem] leading-relaxed text-ink"><strong className="font-semibold">Tip:</strong> {item.tip}</p> : null}
                <Button ref={next} type="submit" size="lg" full iconRight={ArrowRight}>{index + 1 >= items.length ? 'See my score' : 'Next word'}</Button>
              </div>
            ) : (
              <Button type="submit" size="lg" full variant="skill" className="mt-4" disabled={value.trim() === ''}>Check</Button>
            )}
          </form>
        </motion.main>
      </AnimatePresence>
    </div>
  );
}

const PRAISE = ['Spot on!', 'Perfect!', 'Nailed it!', 'Exactly right!', 'Lovely!'];
const pickPraise = (i: number) => PRAISE[i % PRAISE.length] ?? 'Correct!';
