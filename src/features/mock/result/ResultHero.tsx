import { Calculator, PartyPopper } from 'lucide-react';
import { BandGauge } from '@/graphics/charts';
import { Mascot, TrophyScene } from '@/graphics/art';
import { formatBand } from '@/lib/scoring';
import { Card, cx } from '@/ui';
import { SECTION_LABEL, SECTION_ORDER, type Scope } from '../logic/constants';
import { explainOverall, meanBand, type MockDetail } from '../logic/score';

/** The headline: the overall band (or the section band), how it was rounded, and a small celebration. */
export function ResultHero({ detail, title, when }: { detail: MockDetail; title: string; when: string }) {
  const scope: Scope = detail.scope;
  const single = scope === 'full' ? null : scope;
  const band = single ? (detail.bands[single] ?? null) : detail.overall;
  const reached = band !== null && band >= detail.target;
  const four = SECTION_ORDER.map((s) => detail.bands[s]);
  const all = four.every((b): b is number => b !== undefined) ? (four as [number, number, number, number]) : null;
  const explained = all ? explainOverall(all) : null;
  const written = scope === 'full' && !all ? meanBand(SECTION_ORDER.flatMap((s) => detail.bands[s] ?? [])) : null;

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] md:items-center">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center gap-3">
            <Mascot mood={band === null ? 'think' : reached ? 'cheer' : 'proud'} size={72} animated className="shrink-0" />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold uppercase tracking-wide text-skill-ink">{when}</p>
              <p className="font-display text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                {band === null ? 'Well done for sitting it' : reached ? 'You reached your target!' : 'A solid rehearsal'}
              </p>
            </div>
          </div>
          <p className="text-[0.9375rem] leading-relaxed text-muted">
            {single
              ? `Your ${SECTION_LABEL[single]} band from ${title}. Bands are estimates: Listening and Reading use the official conversion tables, Writing and Speaking come from your own marking.`
              : all
                ? 'Your overall band is the average of the four section bands, rounded the IELTS way. Treat it as an estimate.'
                : 'Speaking was skipped, so there is no overall band this time. Your three section bands are below.'}
          </p>

          {explained ? (
            <div className="rounded-2xl bg-surface-2 p-4">
              <p className="flex items-center gap-2 font-display text-sm font-bold text-ink">
                <Calculator aria-hidden="true" className="size-4 text-skill" /> How the rounding works
              </p>
              <p className="mt-2 font-display text-base font-bold text-ink tabular">
                ({all?.map(formatBand).join(' + ')}) ÷ 4 = {Math.round(explained.mean * 1000) / 1000}
                <span className="text-muted"> → </span>
                <span className="text-skill-ink">{formatBand(explained.band)}</span>
              </p>
              <p className="mt-1 text-sm text-muted">{explained.sentence}</p>
            </div>
          ) : written !== null ? (
            <p className="rounded-2xl bg-surface-2 p-4 text-sm text-muted">
              The average of your three written-paper bands is about <strong className="text-ink tabular">{formatBand(written)}</strong>. Add Speaking next time for a full overall band.
            </p>
          ) : null}
          {reached ? (
            <p className="inline-flex items-center gap-2 self-start rounded-full bg-good-soft px-3 py-1.5 text-sm font-semibold text-good-ink">
              <PartyPopper aria-hidden="true" className="size-4" /> Target {formatBand(detail.target)} reached
            </p>
          ) : null}
        </div>

        <div className={cx('relative order-first flex flex-col items-center md:order-none', reached && 'pt-2')}>
          {reached ? <TrophyScene className="pointer-events-none absolute inset-x-0 -top-6 mx-auto w-full max-w-[16rem] opacity-30" /> : null}
          <BandGauge band={band} target={detail.target} label={single ? `${SECTION_LABEL[single]} band` : 'Overall band'} className="relative w-full max-w-[16rem]" />
        </div>
      </div>
    </Card>
  );
}
