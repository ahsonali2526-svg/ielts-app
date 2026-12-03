import { ChevronRight, Lightbulb } from 'lucide-react';
import type { ReactNode } from 'react';
import { loadTips, manifest, useContent, type TipItem } from '@/content';
import { dayKey } from '@/lib/dates';
import { dailySeed, pick } from '@/lib/random';
import { Card, cx, Skeleton } from '@/ui';
import { flattenPacks } from '../logic';
import { BubblesArt, FlipCardsArt } from '../parts';

const packCount = (list: readonly { count: number }[]) => list.reduce((n, p) => n + (Number.isFinite(p.count) ? p.count : 0), 0);

function ExtraCard({ to, art, title, body, cta }: { to: string; art: ReactNode; title: string; body: string; cta: string }) {
  return (
    <Card to={to} padding="none" className="group flex items-center gap-4 p-4 sm:p-5">
      <div className="shrink-0 transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105">{art}</div>
      <div className="min-w-0">
        <h3 className="font-display text-lg leading-snug font-extrabold tracking-tight text-ink">{title}</h3>
        <p className="mt-0.5 text-sm leading-relaxed text-muted">{body}</p>
        <p className="mt-2 inline-flex items-center gap-0.5 font-display text-sm font-bold text-skill-ink">
          {cta}
          <ChevronRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={2.5} />
        </p>
      </div>
    </Card>
  );
}

/** The FAQ and Myths vs facts doorways, with live counts from the content bank. */
export function ExtraCards({ className }: { className?: string }) {
  const faq = packCount(manifest.faq);
  const myths = packCount(manifest.myths);
  return (
    <div className={cx('grid gap-4', className)}>
      <ExtraCard
        to="/guide/faq"
        art={<BubblesArt />}
        title="Questions and answers"
        body="Straight answers about booking, scores and results."
        cta={faq > 0 ? `${faq} answers` : 'Open'}
      />
      <ExtraCard
        to="/guide/myths"
        art={<FlipCardsArt />}
        title="Myths vs facts"
        body="Things people believe about IELTS. Flip each card to bust it."
        cta={myths > 0 ? `Bust ${myths} myths` : 'Open'}
      />
    </div>
  );
}

const TIP_LABELS: Record<string, string> = {
  listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking', vocabulary: 'Vocabulary', grammar: 'Grammar', mindset: 'Mindset',
};

/** One tip a day from the tips bank, the same all day. Hidden when the bank has no tips. */
export function TipOfTheDay({ className }: { className?: string }) {
  const { data, loading, error } = useContent(() => (manifest.tips.length > 0 ? loadTips() : Promise.resolve([])), []);
  if (manifest.tips.length === 0 || error) return null;
  if (loading) {
    return (
      <Card tone="soft" padding="sm" className={cx('flex items-center gap-4', className)} aria-busy="true">
        <Skeleton className="size-11 shrink-0 rounded-2xl" />
        <Skeleton variant="text" lines={2} className="flex-1" />
      </Card>
    );
  }
  const today = dayKey();
  const tip = pick<TipItem>(flattenPacks(data), dailySeed(today, 'guide-tip'));
  if (!tip) return null;
  return (
    <Card tone="soft" padding="sm" className={cx('flex items-start gap-4 sm:items-center', className)}>
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[color-mix(in_oklab,var(--gold)_24%,var(--surface))] text-warn-ink">
        <Lightbulb className="size-5 animate-wiggle" />
      </span>
      <p className="min-w-0 text-[0.9375rem] leading-relaxed text-ink">
        <span className="mr-2 font-display font-extrabold text-warn-ink">Tip of the day · {TIP_LABELS[tip.skill] ?? 'Study'}</span>
        <span className="max-sm:block">{tip.text}</span>
      </p>
    </Card>
  );
}
