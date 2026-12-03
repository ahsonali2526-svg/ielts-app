/**
 * One word in a deck's list. Collapsed: term, part of speech, a short meaning, band and memory strength. Expanded:
 * definition, the example with the word highlighted, IPA, collocations, synonyms, family, the usage note, read
 * aloud, bookmark and its SRS stage.
 */
import { memo, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, BookmarkCheck, ChevronDown, Lightbulb } from 'lucide-react';
import type { VocabItem } from '@/content';
import { SpeakButton } from '@/engine/audio';
import { Badge, IconButton, cx, useReducedMotion } from '@/ui';
import { highlightParts } from '../logic/highlight';
import type { WordStage } from '../logic/progress';
import { StrengthDots } from '../parts';

interface WordRowProps {
  item: VocabItem;
  stage: WordStage;
  open: boolean;
  saved: boolean;
  onToggle: (id: string) => void;
  onSave: (id: string) => void;
  /** Scroll into view when opened from a link (?word=). */
  focus?: boolean;
}

export const WordRow = memo(function WordRow({ item, stage, open, saved, onToggle, onSave, focus }: WordRowProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLLIElement>(null);
  const panelId = `word-${item.id}`;
  useEffect(() => {
    if (focus) ref.current?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }, [focus, reduce]);

  return (
    <li ref={ref} className={cx('list-none rounded-3xl border bg-surface transition-[box-shadow,border-color]', open ? 'border-skill/40 shadow-raised' : 'border-line shadow-card')}>
      <div className="flex items-center gap-2 p-2 pl-3 sm:gap-3 sm:pl-4">
        <SpeakButton text={item.term} size="sm" variant="ghost" className="shrink-0" />
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => onToggle(item.id)}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl py-1 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-[1.0625rem] font-extrabold tracking-tight text-ink">{item.term}</span>
              <span className="text-[0.8125rem] italic text-muted">{item.pos}</span>
            </span>
            {open ? null : <span className="mt-0.5 block truncate text-[0.9375rem] text-muted">{item.definition}</span>}
          </span>
          <span className="hidden shrink-0 items-center gap-2 sm:flex">
            <StrengthDots strength={stage.strength} />
            <span className={cx('w-16 text-[0.8125rem] font-semibold', stage.due ? 'text-warn-ink' : stage.strength === 0 ? 'text-faint' : 'text-muted')}>{stage.due ? 'Due now' : stage.label}</span>
          </span>
          <Badge tone="neutral" size="sm" className="shrink-0 tabular">Band {item.band}</Badge>
          <ChevronDown aria-hidden="true" className={cx('size-5 shrink-0 text-muted transition-transform duration-200', open && 'rotate-180')} />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id={panelId}
            key="panel"
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="overflow-hidden"
          >
            <WordDetail item={item} stage={stage} saved={saved} onSave={() => onSave(item.id)} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
});

function WordDetail({ item, stage, saved, onSave }: { item: VocabItem; stage: WordStage; saved: boolean; onSave: () => void }) {
  const parts = highlightParts(item.example, item.term, item.pos);
  return (
    <div className="border-t border-line/70 px-4 pb-5 pt-4 sm:px-5">
      <div className="flex flex-wrap items-center gap-2">
        {item.ipa ? <span className="font-serif text-[1.0625rem] text-muted">{item.ipa}</span> : null}
        {item.register && item.register !== 'neutral' ? <Badge tone="info" size="sm">{item.register}</Badge> : null}
        <Badge tone={stage.due ? 'warn' : stage.strength === 4 ? 'gold' : stage.strength === 0 ? 'neutral' : 'skill'} size="sm">
          {stage.label}{stage.when ? ` · ${stage.when}` : ''}
        </Badge>
        <span className="ml-auto">
          <IconButton label={saved ? 'Remove from saved words' : 'Save this word'} icon={saved ? BookmarkCheck : Bookmark} variant={saved ? 'soft' : 'ghost'} aria-pressed={saved} onClick={onSave} />
        </span>
      </div>
      <p className="mt-2 text-pretty text-[1.0625rem] leading-relaxed text-ink">{item.definition}</p>
      <div className="mt-3 flex items-start gap-2 rounded-2xl bg-surface-2 p-3.5">
        <p className="flex-1 font-serif text-[1.0625rem] leading-relaxed text-ink">
          {parts.map((p, i) => (p.hit ? <mark key={i} className="rounded bg-skill-soft px-0.5 font-semibold text-skill-ink">{p.text}</mark> : <span key={i}>{p.text}</span>))}
        </p>
        <SpeakButton text={item.example} size="sm" variant="ghost" label="Listen to the example" className="shrink-0" />
      </div>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        <ChipList label="Collocations" items={item.collocations} strong />
        <ChipList label="Synonyms" items={item.synonyms} />
        <ChipList label="Opposites" items={item.antonyms} />
        <ChipList label="Word family" items={item.family} />
      </dl>
      {item.note ? (
        <p className="mt-4 flex gap-2.5 rounded-2xl border border-warn/30 bg-warn-soft p-3.5 text-[0.9375rem] leading-relaxed text-ink">
          <Lightbulb aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warn-ink" />
          <span>{item.note}</span>
        </p>
      ) : null}
    </div>
  );
}

function ChipList({ label, items, strong }: { label: string; items: readonly string[] | undefined; strong?: boolean }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <dt className="mb-1.5 text-[0.75rem] font-bold uppercase tracking-wider text-faint">{label}</dt>
      <dd className="flex flex-wrap gap-1.5">
        {items.map((t) => (
          <span key={t} className={cx('rounded-full px-2.5 py-1 text-[0.875rem]', strong ? 'bg-skill-soft font-semibold text-skill-ink' : 'bg-surface-2 text-ink ring-1 ring-line')}>
            {t}
          </span>
        ))}
      </dd>
    </div>
  );
}
