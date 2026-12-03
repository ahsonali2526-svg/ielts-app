/**
 * The flashcard: a 3D flip between the prompt and the answer. Both faces share one grid cell, so the card is always
 * as tall as its taller face and never jumps. Under reduced motion it cross-fades instead of turning.
 */
import { motion } from 'motion/react';
import { Lightbulb, RotateCcw } from 'lucide-react';
import { SpeakButton } from '@/engine/audio';
import { Badge, Kbd, cx, useReducedMotion } from '@/ui';
import { highlightParts } from '../logic/highlight';
import type { StudyCard } from '../logic/session';
import { Contain } from '../parts';

interface FlashcardProps {
  card: StudyCard;
  flipped: boolean;
  onFlip: () => void;
  /** Show the "Space" hint (hidden on touch screens). */
  keyHints?: boolean;
}

const faceBase = 'relative col-start-1 row-start-1 flex min-h-[19rem] flex-col rounded-[2rem] border p-6 shadow-raised [backface-visibility:hidden] sm:min-h-[21rem] sm:p-8';

export function Flashcard({ card, flipped, onFlip, keyHints = true }: FlashcardProps) {
  const reduce = useReducedMotion();
  const { item } = card;
  const meaningFirst = card.prompt === 'meaning';

  const front = meaningFirst ? (
    <>
      <p className="text-[0.8125rem] font-bold uppercase tracking-wider text-skill-ink">Which {item.pos === 'phrase' || item.pos.includes(' ') ? 'expression' : 'word'} means this?</p>
      <p className="my-auto text-balance py-6 text-center font-display text-[1.375rem] font-bold leading-snug text-ink sm:text-2xl">{item.definition}</p>
      <p className="text-center text-[0.9375rem] text-muted"><span className="italic">{item.pos}</span>, {shapeHint(item.term)}</p>
    </>
  ) : (
    <>
      <p className="text-[0.8125rem] font-bold uppercase tracking-wider text-skill-ink">What does it mean?</p>
      <div className="my-auto flex flex-col items-center gap-3 py-6 text-center">
        <h2 className="text-balance break-words font-display text-[2.25rem] font-extrabold leading-tight tracking-tight text-ink sm:text-5xl">{item.term}</h2>
        <p className="flex flex-wrap items-center justify-center gap-x-2 text-[1.0625rem] text-muted">
          <span className="italic">{item.pos}</span>
          {item.ipa ? <span className="font-serif">{item.ipa}</span> : null}
        </p>
        <Contain><SpeakButton text={item.term} size="lg" variant="solid" /></Contain>
      </div>
    </>
  );

  const parts = highlightParts(item.example, item.term, item.pos);
  const back = (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-display text-[1.75rem] font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">{item.term}</h2>
          <p className="mt-0.5 flex flex-wrap gap-x-2 text-[0.9375rem] text-muted">
            <span className="italic">{item.pos}</span>
            {item.ipa ? <span className="font-serif">{item.ipa}</span> : null}
          </p>
        </div>
        <Contain className="shrink-0"><SpeakButton text={item.term} size="md" /></Contain>
      </div>
      <p className="mt-4 text-pretty text-[1.125rem] leading-relaxed text-ink">{item.definition}</p>
      <div className="mt-4 flex items-start gap-2 rounded-2xl bg-surface-2 p-4">
        <p className="flex-1 font-serif text-[1.0625rem] leading-relaxed text-ink">
          {parts.map((p, i) => (p.hit ? <mark key={i} className="rounded bg-skill-soft px-0.5 font-semibold text-skill-ink">{p.text}</mark> : <span key={i}>{p.text}</span>))}
        </p>
        <Contain className="shrink-0"><SpeakButton text={item.example} size="sm" variant="ghost" label="Listen to the example" /></Contain>
      </div>
      {item.collocations && item.collocations.length > 0 ? (
        <div className="mt-4">
          <p className="mb-1.5 text-[0.75rem] font-bold uppercase tracking-wider text-faint">Goes with</p>
          <ul className="flex flex-wrap gap-1.5">
            {item.collocations.map((c) => <li key={c}><Badge tone="skill" size="md">{c}</Badge></li>)}
          </ul>
        </div>
      ) : null}
      {item.note ? (
        <p className="mt-4 flex gap-2 text-[0.9375rem] leading-relaxed text-muted">
          <Lightbulb aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warn-ink" />
          <span className="line-clamp-3">{item.note}</span>
        </p>
      ) : null}
    </>
  );

  return (
    <div className="[perspective:1600px]">
      <motion.div
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={flipped ? `Answer: ${item.term}. ${item.definition}. Tap to turn back.` : meaningFirst ? 'Think of the word, then tap to check' : `${item.term}. Think of the meaning, then tap to check`}
        onClick={onFlip}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && !e.repeat) {
            e.preventDefault();
            onFlip();
          }
        }}
        className="relative grid cursor-pointer select-none rounded-[2rem] outline-offset-4 [transform-style:preserve-3d]"
        initial={false}
        animate={reduce ? undefined : { rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
      >
        <div
          inert={flipped}
          className={cx(faceBase, 'border-line bg-surface', reduce && (flipped ? 'invisible opacity-0' : 'opacity-100'), 'transition-opacity')}
        >
          {front}
          <p className="mt-2 flex items-center justify-center gap-2 text-[0.875rem] font-semibold text-muted">
            <RotateCcw aria-hidden="true" className="size-4" /> Tap to turn over
            {keyHints ? <span className="hidden items-center gap-1 lg:inline-flex">or press <Kbd>Space</Kbd></span> : null}
          </p>
        </div>
        <div
          inert={!flipped}
          className={cx(faceBase, 'border-skill/30 bg-surface', reduce ? (flipped ? 'opacity-100' : 'invisible opacity-0') : '[transform:rotateY(180deg)]', 'transition-opacity')}
        >
          {back}
        </div>
      </motion.div>
    </div>
  );
}

/** "9 letters, starts with “s”" or "2 words, starts with “c”": a nudge, not the answer. */
export function shapeHint(term: string): string {
  const words = term.trim().split(/\s+/).filter(Boolean);
  const first = term.trim().charAt(0);
  return words.length > 1 ? `${words.length} words, starts with “${first}”` : `${term.trim().length} letters, starts with “${first}”`;
}
