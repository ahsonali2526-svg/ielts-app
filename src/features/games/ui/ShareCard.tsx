/** The daily challenge result as shareable text: copy (Clipboard API, then a fallback) and native share when offered. */
import { Check, Copy, Share2 } from 'lucide-react';
import { useState } from 'react';
import { StreakFlame } from '@/graphics/art';
import { Button, Card, cx, toast } from '@/ui';
import { shareText } from '../logic/daily';
import { DailyWeek, useDailyHistory } from './DailyWeek';

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* blocked (sandboxed iframe, no permission): try the old way */
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    // execCommand is deprecated but still the only fallback where the Clipboard API is blocked.
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function canShare(): boolean {
  try {
    return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  } catch {
    return false;
  }
}

export interface ShareCardProps {
  day: string;
  correct: number;
  total: number;
  score: number;
  marks: boolean[];
  practice: boolean;
}

export function ShareCard({ day, correct, total, score, marks, practice }: ShareCardProps) {
  const { streak } = useDailyHistory(day);
  const [copied, setCopied] = useState(false);
  const shareable = canShare();
  const text = shareText({ day, correct, total, score, marks, streak });

  const copy = async () => {
    const ok = await copyText(text);
    setCopied(ok);
    if (ok) toast.success('Copied. Paste it anywhere to share.');
    else toast.info('Copying is blocked here. Select the text and copy it yourself.');
  };

  const share = async () => {
    try {
      await navigator.share({ text });
    } catch {
      /* cancelled or blocked: nothing to do */
    }
  };

  return (
    <Card padding="md" className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <StreakFlame days={streak} active={!practice || streak > 0} size={52} />
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold text-ink">
            {streak > 1 ? `${streak}-day challenge streak` : 'Daily challenge done'}
          </h2>
          <p className="text-sm text-muted">Come back tomorrow for a new set.</p>
        </div>
      </div>
      <DailyWeek today={day} />
      <pre
        className="overflow-x-auto rounded-2xl bg-surface-2 p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink select-all"
        aria-label="Your result to share"
      >
        {text}
      </pre>
      <div className={cx('grid gap-2', shareable && 'sm:grid-cols-2')}>
        <Button variant="soft" full icon={copied ? Check : Copy} onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy result'}
        </Button>
        {shareable ? (
          <Button variant="outline" full icon={Share2} onClick={() => void share()}>
            Share
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
