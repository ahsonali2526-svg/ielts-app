import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useProgress } from '@/store';
import { cx, IconButton, ProgressRing, SkillScope } from '@/ui';
import { countRead, formatMinutes, isRead, type Shelf } from '../logic';
import { ArticleCard, ShelfArt } from '../parts';

export interface ShelfRowProps {
  shelf: Shelf;
  /** `row`: one horizontally scrolling shelf (browse). `grid`: every card visible (one shelf chosen). */
  layout?: 'row' | 'grid';
}

/** One illustrated shelf of article cards with its own colour, reading time and progress. */
export function ShelfRow({ shelf, layout = 'row' }: ShelfRowProps) {
  const done = useProgress((s) => s.done);
  const read = countRead(shelf.articles, done);
  const total = shelf.articles.length;
  const headingId = `shelf-${shelf.id}`;
  const scroller = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    if (layout !== 'row') return undefined;
    measure();
    const el = scroller.current;
    if (!el) return undefined;
    el.addEventListener('scroll', measure, { passive: true });
    let observer: ResizeObserver | undefined;
    try {
      observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : undefined;
      observer?.observe(el);
    } catch {
      observer = undefined;
    }
    return () => {
      el.removeEventListener('scroll', measure);
      observer?.disconnect();
    };
  }, [layout, measure]);

  const page = (direction: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    try {
      el.scrollBy({ left: direction * Math.max(280, el.clientWidth * 0.85), behavior: 'smooth' });
    } catch {
      el.scrollLeft += direction * el.clientWidth * 0.85;
    }
  };

  const complete = total > 0 && read === total;
  return (
    <SkillScope skill={shelf.skill} as="section" aria-labelledby={headingId} className="scroll-mt-24">
      <div className="flex items-center gap-3 sm:gap-4">
        <ShelfArt shelf={shelf.id} className="size-14 sm:size-[4.25rem]" />
        <div className="min-w-0 flex-1">
          <h3 id={headingId} className="font-display text-xl font-extrabold tracking-tight text-ink [word-spacing:0.06em] sm:text-[1.375rem]">
            {shelf.label}
          </h3>
          <p className="mt-0.5 text-sm text-muted sm:text-[0.9375rem]">
            <span className="max-sm:hidden">{shelf.blurb} · </span>
            {total} {total === 1 ? 'article' : 'articles'} · {formatMinutes(shelf.minutes)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="flex items-center gap-2.5">
            <span className="hidden text-right text-[0.8125rem] leading-tight font-semibold text-muted sm:block">
              <span className={cx('tabular block font-display text-base font-extrabold', complete ? 'text-good-ink' : 'text-ink')}>
                {read} of {total}
              </span>
              read
            </span>
            <ProgressRing value={read} max={Math.max(1, total)} size={44} thickness={5} tone={complete ? 'good' : 'skill'} label={`${shelf.label}: ${read} of ${total} read`}>
              <span className="tabular font-display text-xs font-extrabold text-ink sm:hidden">{read}</span>
            </ProgressRing>
          </div>
          {layout === 'row' ? (
            <div className="hidden gap-1 lg:flex">
              <IconButton label={`Scroll ${shelf.label} back`} icon={ChevronLeft} variant="outline" size="sm" round disabled={edges.start} onClick={() => page(-1)} />
              <IconButton label={`Scroll ${shelf.label} on`} icon={ChevronRight} variant="outline" size="sm" round disabled={edges.end} onClick={() => page(1)} />
            </div>
          ) : null}
        </div>
      </div>

      {layout === 'row' ? (
        <div className="relative">
          <ul
            ref={scroller}
            className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pt-2 pb-5 sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6 lg:-mx-10 lg:scroll-px-10 lg:px-10"
          >
            {shelf.articles.map((a, i) => (
              <li key={a.id} className="w-[16.25rem] shrink-0 snap-start sm:w-[17.5rem]">
                <ArticleCard article={a} number={i + 1} read={isRead(done, a.id)} headingLevel="h4" />
              </li>
            ))}
          </ul>
          {/* The shelf plank the cards stand on. */}
          <div aria-hidden="true" className="pointer-events-none -mt-3 h-2.5 rounded-full bg-linear-to-r from-skill/30 via-skill/15 to-transparent" />
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {shelf.articles.map((a, i) => (
            <li key={a.id}>
              <ArticleCard article={a} number={i + 1} read={isRead(done, a.id)} headingLevel="h4" />
            </li>
          ))}
        </ul>
      )}
    </SkillScope>
  );
}
