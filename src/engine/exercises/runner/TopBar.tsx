/** Runner top bar: close, animated progress, the correct-answer streak and optional hearts. */
import { useEffect, useState } from 'react';
import { Flame, Heart, X } from 'lucide-react';
import { cx, IconButton, ProgressBar } from '@/ui';

export interface TopBarProps {
  done: number;
  total: number;
  streak: number;
  lives: number | null;
  maxLives: number | null;
  onClose?: () => void;
  title?: string;
  review: boolean;
}

/** True once the page has scrolled, so the bar only frosts when content actually passes under it. */
function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return scrolled;
}

export function TopBar({ done, total, streak, lives, maxLives, onClose, title, review }: TopBarProps) {
  const scrolled = useScrolled();
  return (
    <div
      className={cx(
        'sticky top-[var(--c9-top-offset,0px)] z-20 -mx-4 rounded-b-3xl px-4 pt-3 pb-3 transition-[background-color,box-shadow] duration-200 sm:-mx-6 sm:px-6',
        scrolled && 'bg-bg/85 shadow-card backdrop-blur-lg',
      )}
    >
      <div className="flex items-center gap-2 sm:gap-3">
        {onClose ? <IconButton label="Close practice" icon={X} variant="ghost" onClick={onClose} className="-ml-2 text-muted" tooltip="bottom" /> : null}
        <div className="min-w-0 flex-1">
          <ProgressBar value={done} max={Math.max(1, total)} size="lg" glow aria-label={`Question ${Math.min(total, done + 1)} of ${total}`} />
        </div>
        {streak >= 2 ? (
          <span
            key={streak}
            aria-label={`${streak} in a row`}
            className="animate-pop inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-warn-soft px-2.5 font-display text-sm font-extrabold text-warn-ink tabular"
          >
            <Flame aria-hidden="true" className="size-4 fill-current text-flame" />
            {streak}
          </span>
        ) : null}
        {lives !== null ? (
          <span
            key={`h${lives}`}
            aria-label={`${lives} of ${maxLives ?? lives} hearts left`}
            className={cx('inline-flex h-9 shrink-0 items-center gap-1 px-1 font-display text-base font-extrabold text-bad-ink tabular', lives < (maxLives ?? 0) && 'animate-wiggle')}
          >
            <Heart aria-hidden="true" className={cx('size-6', lives > 0 ? 'fill-current text-bad' : 'text-faint')} />
            {lives}
          </span>
        ) : null}
      </div>
      {title || review ? (
        <p className="mt-2 flex min-w-0 items-center gap-2 text-sm font-semibold text-muted">
          {title ? <span className="truncate">{title}</span> : null}
          {review ? <span className="shrink-0 rounded-full bg-skill-soft px-2.5 py-0.5 text-xs font-bold text-skill-ink">Review round</span> : null}
        </p>
      ) : null}
    </div>
  );
}
