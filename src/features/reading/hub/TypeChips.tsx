import { AnimatePresence, motion } from 'motion/react';
import { BookOpenText, Lightbulb } from 'lucide-react';
import type { ArticleEntry, QuestionType } from '@/content';
import { QUESTION_TYPE_META } from '@/engine/questions';
import { Button, FilterChips, useReducedMotion } from '@/ui';

interface TypeChipsProps {
  types: { type: QuestionType; count: number }[];
  value: QuestionType | null;
  onChange: (type: QuestionType | null) => void;
  /** The guide article for the chosen type, if the bank has one. */
  article: ArticleEntry | undefined;
}

const ALL = 'all';

/** "Practise a question type": chips that narrow the list to sets with that type, plus a strategy tip and guide link. */
export function TypeChips({ types, value, onChange, article }: TypeChipsProps) {
  const reduce = useReducedMotion();
  if (!types.length) return null;
  const meta = value ? QUESTION_TYPE_META[value] : null;
  return (
    <div>
      <h2 className="text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-muted">Practise a question type</h2>
      <FilterChips<string>
        bleed
        size="sm"
        label="Practise a question type"
        className="mt-1"
        options={[{ value: ALL, label: 'All types' }, ...types.map((t) => ({ value: t.type, label: QUESTION_TYPE_META[t.type].short, count: t.count }))]}
        value={value ?? ALL}
        onChange={(v) => onChange(v === ALL ? null : (v as QuestionType))}
      />
      <AnimatePresence initial={false} mode="wait">
        {meta && value ? (
          <motion.div
            key={value}
            initial={reduce ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="mt-3 flex flex-col gap-3 rounded-2xl border border-skill/25 bg-skill-soft px-4 py-3.5 sm:flex-row sm:items-center"
          >
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-skill-ink shadow-card max-sm:hidden">
              <Lightbulb className="size-5" />
            </span>
            <p className="min-w-0 flex-1 text-[0.9375rem] leading-relaxed text-ink">
              <strong className="font-bold">{meta.label}.</strong> {meta.tip}
            </p>
            {article ? (
              <Button variant="soft" size="sm" icon={BookOpenText} to={`/guide/article/${article.id}`} className="shrink-0 self-start sm:self-center">
                Read the guide
              </Button>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
