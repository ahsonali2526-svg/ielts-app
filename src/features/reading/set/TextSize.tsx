import { AArrowDown, AArrowUp } from 'lucide-react';
import { IconButton, cx } from '@/ui';
import { TEXT_SIZES, type TextSize } from '../session';

interface TextSizeControlProps {
  value: TextSize;
  onChange: (size: TextSize) => void;
  /** Hide the percentage (phones). */
  compact?: boolean;
  className?: string;
}

/** Smaller / larger passage text, like the size option on the computer-delivered test. */
export function TextSizeControl({ value, onChange, compact = false, className }: TextSizeControlProps) {
  const index = TEXT_SIZES.indexOf(value);
  const smaller = TEXT_SIZES[index - 1];
  const larger = TEXT_SIZES[index + 1];
  return (
    <div role="group" aria-label="Passage text size" className={cx('inline-flex shrink-0 items-center rounded-full border border-line bg-surface p-0.5', className)}>
      <IconButton label="Smaller text" icon={AArrowDown} size="sm" round variant="ghost" disabled={smaller === undefined} onClick={() => smaller !== undefined && onChange(smaller)} />
      {compact ? null : (
        <span className="w-10 text-center text-xs font-bold text-muted tabular" aria-live="polite">
          {Math.round(value * 100)}%
        </span>
      )}
      <IconButton label="Larger text" icon={AArrowUp} size="sm" round variant="ghost" disabled={larger === undefined} onClick={() => larger !== undefined && onChange(larger)} />
    </div>
  );
}
