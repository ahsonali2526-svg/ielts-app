/**
 * Building blocks every Settings section shares: the section card with its coloured icon tile, and a setting row
 * (label and help text beside the control from `md` up, stacked on phones).
 */
import { useId, type ReactNode } from 'react';
import { Card, cx, SkillScope } from '@/ui';
import { sectionDomId, type SectionMeta } from '../logic/sections';

export interface SettingsSectionProps {
  meta: SectionMeta;
  /** Extra content at the right of the card header (a badge, a status). */
  aside?: ReactNode;
  /** Stagger index for the entrance animation. */
  index?: number;
  children: ReactNode;
}

export function SettingsSection({ meta, aside, index = 0, children }: SettingsSectionProps) {
  const headingId = useId();
  const Icon = meta.icon;
  return (
    <section
      id={sectionDomId(meta.id)}
      aria-labelledby={headingId}
      // Room for the phone's sticky top bar and jump row, or the desktop's top edge, when jumped to.
      className="animate-rise scroll-mt-32 lg:scroll-mt-6"
      style={{ animationDelay: `${Math.min(index, 6) * 50}ms` }}
    >
      <Card padding="none" className="overflow-hidden">
        <header className="flex items-start gap-3.5 border-b border-line/70 px-5 py-4 sm:gap-4 sm:px-6 sm:py-5">
          <SkillScope skill={meta.tone}>
            <span
              aria-hidden="true"
              className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_8px_18px_-10px_var(--skill)]"
            >
              <Icon className="size-5.5" strokeWidth={2.2} />
            </span>
          </SkillScope>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 id={headingId} className="font-display text-xl font-extrabold tracking-tight text-ink [word-spacing:0.06em]">
              {meta.label}
            </h2>
            <p className="mt-0.5 text-[0.9375rem] leading-snug text-muted">{meta.blurb}</p>
          </div>
          {aside ? <div className="hidden shrink-0 pt-1 sm:block">{aside}</div> : null}
        </header>
        <div className="px-5 py-2 sm:px-6">
          {children}
        </div>
      </Card>
    </section>
  );
}

export interface SettingRowProps {
  title: ReactNode;
  description?: ReactNode;
  /** Links the title to a control as its `<label>`. */
  htmlFor?: string;
  /** Id for the title, for `aria-labelledby` on group controls. */
  titleId?: string;
  /** Put the control under the text at every width (for wide controls such as previews). */
  stacked?: boolean;
  className?: string;
  children: ReactNode;
}

export function SettingRow({ title, description, htmlFor, titleId, stacked = false, className, children }: SettingRowProps) {
  const TitleTag = htmlFor ? 'label' : 'p';
  return (
    <div
      className={cx(
        'border-t border-line/70 py-5 first:border-t-0',
        !stacked && 'md:grid md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] md:items-start md:gap-x-6',
        className,
      )}
    >
      <div className={cx('min-w-0', stacked ? 'mb-3' : 'mb-3 md:mb-0 md:pt-1')}>
        <TitleTag id={titleId} htmlFor={htmlFor} className="block font-display text-[0.9375rem] font-bold text-ink [word-spacing:0.06em]">
          {title}
        </TitleTag>
        {description !== undefined ? <p className="mt-0.5 text-sm leading-snug text-muted">{description}</p> : null}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** A quiet note under a control: what the choice means in plain words. */
export function ControlNote({ icon, children, tone = 'muted', className }: { icon?: ReactNode; children: ReactNode; tone?: 'muted' | 'good' | 'warn' | 'bad'; className?: string }) {
  return (
    <p
      className={cx(
        'mt-2 flex items-start gap-1.5 text-sm leading-snug',
        tone === 'muted' && 'text-muted',
        tone === 'good' && 'text-good-ink',
        tone === 'warn' && 'text-warn-ink',
        tone === 'bad' && 'text-bad-ink',
        className,
      )}
    >
      {icon ? <span className="mt-px inline-flex shrink-0 [&>svg]:size-4">{icon}</span> : null}
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Tinted inset panel used for the voice test, microphone check and data actions. */
export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-2xl border border-line bg-surface-2 p-4 sm:p-5', className)}>{children}</div>;
}
