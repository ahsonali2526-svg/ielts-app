import { Mascot } from '@/graphics/art';
import { BarList } from '@/graphics/charts';
import { rawToBand } from '@/lib/scoring';
import { BandBadge, Card, useIsMobile } from '@/ui';
import { summarizeByType } from '../meta';
import type { MarkResult } from '../types';

/** The review header: score ring, an approximate band, and accuracy by question type. */
export function ResultCard({ result, bandKind }: { result: MarkResult; bandKind: 'listening' | 'readingAcademic' | 'readingGeneral' }) {
  const mobile = useIsMobile();
  const pct = result.total ? result.correct / result.total : 0;
  const band = rawToBand(bandKind, result.correct, result.total);
  const rows = summarizeByType(result);
  const headline = pct >= 0.85 ? 'Brilliant work!' : pct >= 0.6 ? 'Good effort!' : 'A useful practice run';
  const sub = pct >= 0.85 ? 'Read the explanations for the few you missed.' : 'Each explanation shows where the answer is in the text.';
  return (
    <Card padding="none" className="mb-5 overflow-hidden">
      <div className="flex items-center gap-4 bg-linear-to-br from-skill-soft to-surface px-5 py-5 sm:gap-5 sm:px-6">
        <Mascot mood={pct >= 0.85 ? 'cheer' : pct >= 0.6 ? 'happy' : 'think'} size={mobile ? 56 : 76} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-extrabold tracking-tight text-ink">{headline}</p>
          <p className="mt-0.5 text-[0.9375rem] text-muted">{sub}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-3xl font-extrabold leading-none tabular text-ink">
            {result.correct}
            <span className="text-lg text-muted">/{result.total}</span>
          </p>
          <div className="mt-2 flex justify-end">
            <BandBadge band={band} size="sm" />
          </div>
        </div>
      </div>
      {rows.length > 1 ? (
        <div className="border-t border-line px-5 py-4 sm:px-6">
          <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.08em] text-muted">By question type</p>
          <BarList
            label="Accuracy by question type"
            sort="none"
            items={rows.map((r) => ({ label: r.label, value: Math.round(r.pct * 100), max: 100, hint: `${r.correct} of ${r.total}`, tone: r.pct >= 0.75 ? 'good' : r.pct >= 0.5 ? 'warn' : 'bad' }))}
            formatValue={(v) => `${v}%`}
          />
        </div>
      ) : null}
      <p className="border-t border-line px-5 py-2.5 text-xs text-muted sm:px-6">Band estimates from a single part are approximate.</p>
    </Card>
  );
}
