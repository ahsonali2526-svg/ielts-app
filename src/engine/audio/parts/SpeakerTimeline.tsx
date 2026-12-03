/**
 * The practice player's progress bar: one segment per turn, sized by its length and coloured by its speaker, so
 * the shape of the conversation is visible at a glance. It is a slider: click a segment or use the arrow keys to
 * jump between turns.
 */
import { useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { cx } from '@/ui';
import { segmentAt, withinSegment, type TimelineSegment } from '../logic/timeline';
import { styleFor, type SpeakerStyle } from '../logic/speakers';

export interface SpeakerTimelineProps {
  timeline: readonly TimelineSegment[];
  styles: Readonly<Record<string, SpeakerStyle>>;
  /** 0..1 */
  progress: number;
  /** Turn at the playhead (-1 = introduction). */
  current: number;
  /** Jump to a turn. Without it the bar is display-only. */
  onSeek?: (index: number) => void;
  className?: string;
}

export function SpeakerTimeline({ timeline, styles, progress, current, onSeek, className }: SpeakerTimelineProps) {
  const ref = useRef<HTMLDivElement>(null);
  const position = Math.max(0, timeline.findIndex((s) => s.index === current));
  const playing = timeline[position];
  const turnCount = timeline.filter((s) => s.index >= 0).length;
  const who = playing ? styleFor(styles, playing.speaker).name : '';
  const valueText = playing ? (playing.index < 0 ? 'Introduction' : `Turn ${playing.index + 1} of ${turnCount}, ${who}`) : 'Not started';
  // Every segment keeps a visible sliver up to about 60 turns; beyond that, sizes are purely proportional so a
  // long script can never push the bar wider than a phone-sized card.
  const dense = timeline.length > 60;

  const seekTo = (pos: number) => {
    const target = timeline[Math.min(Math.max(pos, 0), timeline.length - 1)];
    if (target && onSeek) onSeek(target.index);
  };

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!onSeek || !ref.current) return;
    const box = ref.current.getBoundingClientRect();
    if (box.width <= 0) return;
    const hit = segmentAt(timeline, (event.clientX - box.left) / box.width);
    if (hit) onSeek(hit.index);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!onSeek) return;
    const moves: Record<string, number> = { ArrowLeft: position - 1, ArrowDown: position - 1, ArrowRight: position + 1, ArrowUp: position + 1, Home: 0, End: timeline.length - 1 };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    seekTo(next);
  };

  return (
    <div
      ref={ref}
      role={onSeek ? 'slider' : 'progressbar'}
      tabIndex={onSeek ? 0 : undefined}
      aria-label="Position in the recording"
      aria-valuemin={onSeek ? 1 : 0}
      aria-valuemax={onSeek ? Math.max(1, timeline.length) : 100}
      aria-valuenow={onSeek ? position + 1 : Math.round(progress * 100)}
      aria-valuetext={valueText}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={cx(
        'group relative flex h-7 w-full items-center rounded-full outline-offset-4 select-none',
        timeline.length > 30 ? 'gap-px' : 'gap-[2px]',
        onSeek && 'cursor-pointer',
        className,
      )}
    >
      {timeline.map((segment) => {
        const style = styleFor(styles, segment.speaker);
        const share = withinSegment(segment, progress);
        const isCurrent = segment.index === current;
        return (
          <span
            key={segment.index}
            aria-hidden="true"
            className={cx(
              style.scope,
              'relative h-2.5 overflow-hidden rounded-[3px] transition-[height] duration-200 first:rounded-l-full last:rounded-r-full',
              dense ? 'min-w-0' : 'min-w-[3px]',
              segment.speaker === 'narrator' ? 'bg-line-strong/60' : 'bg-skill/22',
              isCurrent && 'h-4 shadow-[0_0_0_2px_var(--surface),0_0_14px_-2px_var(--skill)]',
              onSeek && 'group-hover:h-3.5',
            )}
            style={{ flexGrow: Math.max(0.0001, segment.end - segment.start), flexBasis: 0 }}
          >
            <span
              className={cx('absolute inset-y-0 left-0', segment.speaker === 'narrator' ? 'bg-muted' : 'bg-linear-to-r from-skill-from to-skill-to')}
              style={{ width: `${share * 100}%` }}
            />
          </span>
        );
      })}
    </div>
  );
}
