/** Quick quizzes from the four pack generators (confusable words, spelling, paraphrase, common mistakes). */
import { useMemo } from 'react';
import { ArrowRight, Blend, CheckCheck, Repeat2, SpellCheck2, type LucideIcon } from 'lucide-react';
import { loadConfused, loadMistakes, loadParaphrase, loadSpelling, manifest, useContent } from '@/content';
import { Card, cx, SkillScope, type SkillScopeKey } from '@/ui';
import { fromConfused, fromMistakes, fromParaphrase, fromSpelling } from '../generators';
import type { PracticeExercise } from '../types';

export type PackQuiz = 'confused' | 'spelling' | 'paraphrase' | 'mistakes';

export const PACK_QUIZZES: Record<PackQuiz, { title: string; blurb: string; icon: LucideIcon; skill: SkillScopeKey; noun: string }> = {
  confused: { title: 'Confusable words', blurb: 'affect or effect? Pick the word that fits.', icon: Blend, skill: 'vocabulary', noun: 'pairs' },
  spelling: { title: 'Spelling', blurb: 'Spot the right spelling among the usual slips.', icon: SpellCheck2, skill: 'vocabulary', noun: 'words' },
  paraphrase: { title: 'Paraphrase', blurb: 'Which rewrite keeps the meaning?', icon: Repeat2, skill: 'reading', noun: 'sentences' },
  mistakes: { title: 'Common mistakes', blurb: 'Which sentence is correct?', icon: CheckCheck, skill: 'grammar', noun: 'mistakes' },
};

const count = (list: readonly { count: number }[]) => list.reduce((s, e) => s + e.count, 0);
const COUNTS: Record<PackQuiz, number> = {
  confused: count(manifest.confused),
  spelling: count(manifest.spelling),
  paraphrase: count(manifest.paraphrase),
  mistakes: count(manifest.mistakes),
};

/** Ten questions from each pack collection, the same all session. */
export function usePackQuizzes(): Record<PackQuiz, PracticeExercise[]> | null {
  const packs = useContent(() => Promise.all([loadConfused(), loadSpelling(), loadParaphrase(), loadMistakes()]), []);
  return useMemo(() => {
    if (!packs.data) return null;
    const [c, s, p, m] = packs.data;
    const opts = { count: 10, seed: 'gallery' };
    return {
      confused: fromConfused(c.flatMap((x) => x.items), opts),
      spelling: fromSpelling(s.flatMap((x) => x.items), opts),
      paraphrase: fromParaphrase(p.flatMap((x) => x.items), opts),
      mistakes: fromMistakes(m.flatMap((x) => x.items), opts),
    };
  }, [packs.data]);
}

export function MoreQuizzes({ ready, onStart }: { ready: Record<PackQuiz, number> | null; onStart: (quiz: PackQuiz) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {(Object.keys(PACK_QUIZZES) as PackQuiz[]).map((id) => {
        const q = PACK_QUIZZES[id];
        const usable = (ready?.[id] ?? 0) > 0;
        return (
          <SkillScope key={id} skill={q.skill}>
            <Card onClick={usable ? () => onStart(id) : undefined} aria-disabled={!usable || undefined} className={cx('flex h-full flex-col gap-3', !usable && 'opacity-60')}>
              <span className="grid size-11 place-items-center rounded-2xl bg-skill-soft text-skill-ink">
                <q.icon aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">{q.title}</h3>
                <p className="mt-0.5 text-[0.9375rem] leading-snug text-muted">{q.blurb}</p>
              </div>
              <p className="flex items-center justify-between text-sm font-bold text-skill-ink">
                <span className="tabular">{COUNTS[id] > 0 ? `${COUNTS[id].toLocaleString('en-GB')} ${q.noun}` : 'Coming soon'}</span>
                {usable ? <ArrowRight aria-hidden="true" className="size-4" /> : null}
              </p>
            </Card>
          </SkillScope>
        );
      })}
    </div>
  );
}
