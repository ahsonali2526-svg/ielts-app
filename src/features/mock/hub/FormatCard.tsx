import { Clock } from 'lucide-react';
import type { Module } from '@/store';
import { Card, SKILL_META, SkillScope } from '@/ui';
import { SECTION_ORDER, sectionInfo } from '../logic/constants';

/** "How the full test works": the four sections on one proportional timeline, then a tile per section. */
export function FormatCard({ module }: { module: Module }) {
  const infos = SECTION_ORDER.map((id) => sectionInfo(id, module));
  const total = infos.reduce((sum, s) => sum + s.minutes, 0);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;

  return (
    <Card padding="lg" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">How the full test works</h2>
          <p className="mt-1 text-[0.9375rem] text-muted">Four sections in the real order. Listening, Reading and Writing run back to back.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 font-display text-sm font-bold text-ink tabular">
          <Clock aria-hidden="true" className="size-4 text-muted" />
          About {hours} h {minutes} min
        </span>
      </div>

      <div className="flex h-3 w-full gap-1 overflow-hidden rounded-full" aria-hidden="true">
        {infos.map((s) => (
          <SkillScope key={s.id} skill={s.id} className="h-full bg-linear-to-r from-skill-from to-skill-to first:rounded-l-full last:rounded-r-full" style={{ flexGrow: s.minutes }} />
        ))}
      </div>

      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {infos.map((s, i) => {
          const Icon = SKILL_META[s.id].icon;
          return (
            <SkillScope key={s.id} skill={s.id} as="li" className="flex flex-col gap-2 rounded-2xl bg-skill-soft/60 p-4">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-card">
                  <Icon aria-hidden="true" className="size-[18px]" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold uppercase tracking-wide text-skill-ink">Section {i + 1}</p>
                  <h3 className="font-display text-base font-extrabold text-ink">{s.label}</h3>
                </div>
              </div>
              <p className="font-display text-sm font-bold text-ink tabular">{s.time}</p>
              <p className="text-sm text-muted">{s.shape}</p>
              <p className="text-sm leading-relaxed text-muted">{s.blurb}</p>
            </SkillScope>
          );
        })}
      </ol>
    </Card>
  );
}
