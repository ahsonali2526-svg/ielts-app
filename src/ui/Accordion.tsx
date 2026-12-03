import { useId, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { cx } from '@/lib/cx';
import { useReducedMotion } from './hooks';
import { renderIcon, type IconProp } from './internal';

export interface AccordionItem {
  id: string;
  title: ReactNode;
  /** The panel body. */
  content: ReactNode;
  icon?: IconProp;
  /** Extra content at the right of the header (a badge, a count). */
  trailing?: ReactNode;
  disabled?: boolean;
}

export interface AccordionProps {
  items: readonly AccordionItem[];
  /** `single`: opening one panel closes the others. `multiple`: any number open. */
  type?: 'single' | 'multiple';
  /** Ids open at first (uncontrolled). */
  defaultOpen?: string | readonly string[];
  /** Ids open now (controlled). */
  open?: readonly string[];
  onOpenChange?: (open: string[]) => void;
  /** `separate`: one card per item. `joined`: one card with dividers. */
  variant?: 'separate' | 'joined';
  /** Heading level used for the item headers. Default `h3`. */
  headingLevel?: 'h2' | 'h3' | 'h4';
  className?: string;
}

function toList(value: string | readonly string[] | undefined): string[] {
  if (value === undefined) return [];
  return typeof value === 'string' ? [value] : [...value];
}

/** Expandable sections (FAQ, tips, explanations) with an animated height. */
export function Accordion({ items, type = 'single', defaultOpen, open, onOpenChange, variant = 'separate', headingLevel: Heading = 'h3', className }: AccordionProps) {
  const baseId = useId();
  const reduce = useReducedMotion();
  const [inner, setInner] = useState<string[]>(() => toList(defaultOpen));
  const openIds = open ?? inner;

  const toggle = (id: string) => {
    const isOpen = openIds.includes(id);
    const next = type === 'single' ? (isOpen ? [] : [id]) : isOpen ? openIds.filter((value) => value !== id) : [...openIds, id];
    if (open === undefined) setInner(next);
    onOpenChange?.(next);
  };

  const joined = variant === 'joined';
  return (
    <div className={cx(joined ? 'divide-y divide-line overflow-hidden rounded-3xl border border-line/70 bg-surface shadow-card' : 'space-y-3', className)}>
      {items.map((item) => {
        const isOpen = openIds.includes(item.id);
        const headerId = `${baseId}-header-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;
        return (
          <div
            key={item.id}
            data-open={isOpen}
            className={cx(!joined && 'overflow-hidden rounded-2xl border bg-surface transition-[border-color,box-shadow] duration-200', !joined && (isOpen ? 'border-skill/45 shadow-raised' : 'border-line/70 shadow-card'))}
          >
            <Heading className="m-0">
              <button
                type="button"
                id={headerId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                disabled={item.disabled}
                onClick={() => toggle(item.id)}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-offset-[-2px] disabled:pointer-events-none disabled:opacity-50 sm:px-5"
              >
                {item.icon ? (
                  <span className={cx('grid size-9 shrink-0 place-items-center rounded-xl transition-colors duration-200 [&>svg]:size-[1.125rem]', isOpen ? 'bg-skill-ink text-surface' : 'bg-skill-soft text-skill-ink')}>
                    {renderIcon(item.icon)}
                  </span>
                ) : null}
                <span className="min-w-0 flex-1 font-display [word-spacing:0.06em] text-base font-bold leading-snug text-ink">{item.title}</span>
                {item.trailing}
                <ChevronDown aria-hidden="true" className={cx('size-5 shrink-0 text-muted transition-transform duration-300 ease-out', isOpen && 'rotate-180 text-skill-ink')} />
              </button>
            </Heading>
            <AnimatePresence initial={false}>
              {isOpen ? (
                <motion.div
                  key="panel"
                  id={panelId}
                  role="region"
                  aria-labelledby={headerId}
                  initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  animate={reduce ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={reduce ? { duration: 0 } : { height: { duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }, opacity: { duration: 0.2 } }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pb-4 pt-0.5 text-[0.9375rem] leading-relaxed text-muted sm:px-5">{item.content}</div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
