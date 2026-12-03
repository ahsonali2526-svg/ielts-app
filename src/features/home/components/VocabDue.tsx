/** A slim reminder that flashcards are waiting, shown only when some are due. */
import { ChevronRight } from 'lucide-react';
import { SkillArt } from '@/graphics/art';
import { Card, SkillScope } from '@/ui';

export function VocabDue({ due }: { due: number }) {
  if (due <= 0) return null;
  const words = `${due.toLocaleString('en-GB')} ${due === 1 ? 'word is' : 'words are'}`;
  return (
    <SkillScope skill="vocabulary">
      <Card to="/vocabulary/review" tone="skill" padding="none" className="group flex items-center gap-4 p-4 sm:p-5">
        <SkillArt skill="vocabulary" size={52} className="shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-base font-extrabold text-ink sm:text-lg">Vocabulary due</span>
          <span className="block text-sm text-muted">{words} ready for review. A few minutes keeps them fresh.</span>
        </span>
        <span className="tabular grid min-w-10 shrink-0 place-items-center rounded-full bg-surface px-2.5 py-1 font-display text-sm font-extrabold text-skill-ink ring-1 ring-skill/30">{due > 99 ? '99+' : due}</span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-skill transition-transform group-hover:translate-x-0.5" />
      </Card>
    </SkillScope>
  );
}
