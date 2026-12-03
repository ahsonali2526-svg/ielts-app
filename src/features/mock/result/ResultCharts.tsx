import type { QuestionType } from '@/content';
import { QUESTION_TYPE_META } from '@/engine/questions';
import { BarList, RadarChart } from '@/graphics/charts';
import { formatBand } from '@/lib/scoring';
import { Card } from '@/ui';
import { SECTION_LABEL, SECTION_ORDER } from '../logic/constants';
import type { MockDetail } from '../logic/score';

/** Skills against the target (radar) and accuracy by question type (bars), weakest first. */
export function ResultCharts({ detail }: { detail: MockDetail }) {
  const banded = SECTION_ORDER.filter((s) => detail.bands[s] !== undefined);
  const types = (Object.entries(detail.byType) as [QuestionType, { correct: number; total: number } | undefined][])
    .flatMap(([type, t]) => (t && t.total > 0 ? [{ type, ...t, pct: Math.round((t.correct / t.total) * 100) }] : []))
    .sort((a, b) => a.pct - b.pct);
  const showRadar = banded.length >= 3;
  if (!showRadar && types.length === 0) return null;

  return (
    <div className={showRadar && types.length ? 'grid gap-4 lg:grid-cols-2' : 'grid gap-4'}>
      {showRadar ? (
        <Card padding="lg" className="flex flex-col gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">Your four skills</h2>
            <p className="mt-1 text-sm text-muted">The dashed shape is your target of {formatBand(detail.target)}. Where yours dips inside it is where practice pays most.</p>
          </div>
          <RadarChart
            axes={SECTION_ORDER.map((s) => ({ label: SECTION_LABEL[s], value: detail.bands[s] ?? 0 }))}
            compare={SECTION_ORDER.map(() => detail.target)}
            tone="brand"
            valueLabel="This test"
            compareLabel="Target"
            formatValue={formatBand}
            className="mx-auto w-full max-w-md"
          />
        </Card>
      ) : null}
      {types.length ? (
        <Card padding="lg" className="flex flex-col gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">By question type</h2>
            <p className="mt-1 text-sm text-muted">Listening and Reading together, weakest first.</p>
          </div>
          <BarList
            sort="none"
            items={types.map((t) => ({
              label: QUESTION_TYPE_META[t.type]?.label ?? t.type,
              value: t.pct,
              max: 100,
              hint: `${t.correct} of ${t.total} right`,
              tone: t.pct >= 75 ? 'good' : t.pct >= 50 ? 'warn' : 'bad',
            }))}
            formatValue={(v) => `${v}%`}
          />
        </Card>
      ) : null}
    </div>
  );
}
