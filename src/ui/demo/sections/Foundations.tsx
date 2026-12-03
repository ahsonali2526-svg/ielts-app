import { ArrowRight, Palette } from 'lucide-react';
import { Card, SKILL_META, SKILLS, SkillScope, cx } from '@/ui';
import { Caption, Section, Specimen } from '../parts';

const SURFACES = [
  { name: 'bg', className: 'bg-bg' },
  { name: 'bg-2', className: 'bg-bg-2' },
  { name: 'surface', className: 'bg-surface' },
  { name: 'surface-2', className: 'bg-surface-2' },
  { name: 'surface-3', className: 'bg-surface-3' },
  { name: 'line', className: 'bg-line' },
  { name: 'line-strong', className: 'bg-line-strong' },
  { name: 'ink', className: 'bg-ink' },
];

const ACCENTS = [
  { name: 'brand', className: 'bg-brand' },
  { name: 'good', className: 'bg-good' },
  { name: 'bad', className: 'bg-bad' },
  { name: 'warn', className: 'bg-warn' },
  { name: 'info', className: 'bg-info' },
  { name: 'gold', className: 'bg-gold' },
  { name: 'flame', className: 'bg-flame' },
  { name: 'brand-soft', className: 'bg-brand-soft' },
];

const SHADOWS = [
  { name: 'shadow-card', className: 'shadow-card', note: 'resting' },
  { name: 'shadow-raised', className: 'shadow-raised', note: 'hover, floating' },
  { name: 'shadow-pop', className: 'shadow-pop', note: 'modals' },
  { name: 'shadow-glow', className: 'shadow-glow', note: 'highlights' },
];

function Swatch({ name, className }: { name: string; className: string }) {
  return (
    <div className="min-w-0">
      <div className={cx('h-12 rounded-xl border border-line', className)} />
      {/* Long token names wrap after their hyphen on phones rather than being cut off. */}
      <p className="mt-1.5 break-words font-mono text-xs leading-snug text-muted">{name}</p>
    </div>
  );
}

export function FoundationsSection() {
  return (
    <Section id="foundations" icon={Palette} title="Foundations" blurb="Nine skill colours, calm surfaces, soft layered shadows. Pick a skill above to recolour the whole page.">
      <Specimen title="Skill scopes" code="SKILL_META · <SkillScope skill>" wide>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SKILLS.map((key) => {
            const meta = SKILL_META[key];
            const Icon = meta.icon;
            return (
              <SkillScope key={key} skill={key} className="h-full">
                <Card to={meta.route} padding="sm" className="group flex h-full items-center gap-3.5">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_10px_18px_-10px_var(--skill)]">
                    <Icon aria-hidden="true" className="size-6" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display [word-spacing:0.06em] text-base font-extrabold tracking-tight text-ink">{meta.label}</span>
                    <span className="block text-sm leading-snug text-muted">{meta.blurb}</span>
                  </span>
                  <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-skill-ink" />
                </Card>
              </SkillScope>
            );
          })}
        </div>
      </Specimen>

      <Specimen title="Colour tokens" code="bg-surface · text-ink · bg-good-soft">
        <Caption>Surfaces and lines</Caption>
        <div className="grid grid-cols-4 gap-3">
          {SURFACES.map((swatch) => (
            <Swatch key={swatch.name} {...swatch} />
          ))}
        </div>
        <Caption>Accents and states</Caption>
        <div className="grid grid-cols-4 gap-3">
          {ACCENTS.map((swatch) => (
            <Swatch key={swatch.name} {...swatch} />
          ))}
        </div>
        <Caption>Current skill scope</Caption>
        <div className="grid grid-cols-4 gap-3">
          <Swatch name="skill" className="bg-skill" />
          <Swatch name="skill-soft" className="bg-skill-soft" />
          <Swatch name="skill-ink" className="bg-skill-ink" />
          <Swatch name="from → to" className="bg-linear-to-br from-skill-from to-skill-to" />
        </div>
      </Specimen>

      <Specimen title="Type and elevation" code="font-display · tabular · shadow-card">
        <p className="font-display [word-spacing:0.06em] text-3xl font-extrabold tracking-tight text-ink">Reach your band</p>
        <p className="mt-1 font-display [word-spacing:0.06em] text-lg font-bold text-ink">Plus Jakarta Sans for headings and numbers</p>
        <p className="mt-2 text-base leading-relaxed text-muted">Inter for interface text: friendly, clear and easy to scan at small sizes.</p>
        <p className="passage mt-2">Source Serif 4 for reading passages, as in the exam booklet.</p>
        <p className="tabular mt-3 font-display [word-spacing:0.06em] text-2xl font-extrabold text-skill-ink">6.5 → 7.0 → 7.5</p>
        <Caption>Shadows</Caption>
        <div className="grid grid-cols-2 gap-4">
          {SHADOWS.map((shadow) => (
            <div key={shadow.name} className={cx('rounded-2xl bg-surface p-3.5', shadow.className)}>
              <p className="font-mono text-xs font-semibold text-ink">{shadow.name}</p>
              <p className="text-xs text-muted">{shadow.note}</p>
            </div>
          ))}
        </div>
      </Specimen>
    </Section>
  );
}
