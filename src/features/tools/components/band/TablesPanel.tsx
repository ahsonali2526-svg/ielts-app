import { Info, Star } from 'lucide-react';
import { bandTable, formatBand, type BandKind } from '@/lib/scoring';
import { Card, EmptyState, cx } from '@/ui';
import { EmptyArt } from '@/graphics/art';
import { SourceNote } from '../SourceNote';
import { officialAnchors, rawDisclaimer, scoringSources } from '../../logic/facts';

const TABLES: readonly { kind: BandKind; title: string; scope: string }[] = [
  { kind: 'listening', title: 'Listening', scope: 'skill-listening' },
  { kind: 'readingAcademic', title: 'Academic Reading', scope: 'skill-reading' },
  { kind: 'readingGeneral', title: 'General Training Reading', scope: 'skill-reading' },
];

/** Part (c): the three raw-score tables, with the published anchor points starred, and the disclaimer. */
export function TablesPanel() {
  const disclaimer = rawDisclaimer();
  const tables = TABLES.map((t) => ({ ...t, rows: bandTable(t.kind), anchors: officialAnchors(t.kind) }));
  const any = tables.some((t) => t.rows.length > 0);

  return (
    <div className="flex flex-col gap-5">
      <SourceNote title="These tables are a guide" sources={scoringSources()}>
        {disclaimer ?? 'IELTS publishes only a few points of each table, and the marks needed vary slightly from test to test.'}
      </SourceNote>

      {!any ? (
        <EmptyState art={<EmptyArt kind="no-content" size={140} />} title="Tables not available" body="The conversion tables are being re-checked. Please come back soon." />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {tables.map((t) => (
            <Card key={t.kind} padding="none" className={cx(t.scope, 'overflow-hidden')}>
              <div className="bg-linear-to-br from-skill-from to-skill-to px-4 py-3 text-white">
                <h3 className="font-display text-base font-extrabold tracking-tight">{t.title}</h3>
                <p className="text-xs text-on-brand/85">Correct answers out of 40</p>
              </div>
              {t.rows.length === 0 ? (
                <p className="p-4 text-sm text-muted">No table yet.</p>
              ) : (
                <table className="w-full text-[0.9375rem]">
                  <caption className="sr-only">{t.title}: correct answers for each band</caption>
                  <thead>
                    <tr className="border-b border-line text-left text-xs font-semibold text-muted">
                      <th scope="col" className="px-4 py-2">Band</th>
                      <th scope="col" className="px-4 py-2 text-right">Correct</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.rows.map((row) => {
                      const anchor = t.anchors.some((a) => a.band === row.band);
                      return (
                        <tr key={row.band} className={cx('border-b border-line/60 last:border-0', anchor && 'bg-skill-soft')}>
                          <th scope="row" className="px-4 py-1.5 text-left font-display font-extrabold tabular text-ink">
                            <span className="inline-flex items-center gap-1.5">
                              {formatBand(row.band)}
                              {anchor ? <Star aria-label="published point" className="size-3.5 fill-current text-skill-ink" /> : null}
                            </span>
                          </th>
                          <td className="px-4 py-1.5 text-right tabular text-ink">{row.min === row.max ? row.min : `${row.min} to ${row.max}`}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </Card>
          ))}
        </div>
      )}

      <p className="flex items-start gap-2 text-sm text-muted">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          <Star aria-hidden="true" className="mr-1 inline size-3.5 fill-current align-[-2px]" />
          marks the points IELTS has published. Fewer correct answers than the lowest row means a band below 2.5.
        </span>
      </p>
    </div>
  );
}
