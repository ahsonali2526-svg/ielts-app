import { useState } from 'react';
import { motion } from 'motion/react';
import { formatBand } from '@/lib/scoring';
import { useProfile } from '@/store';
import { Badge, Card, EmptyState, SectionTitle, cx, useReducedMotion } from '@/ui';
import { EmptyArt } from '@/graphics/art';
import { HalfBandStepper } from '../Steppers';
import { SourceNote } from '../SourceNote';
import { SKILL_LABEL } from '../../logic/bands';
import {
  FOUR_SKILLS, australiaLevels, australiaNote, learnerText, cefrFor, cefrNote, cefrRows, cefrSource, clbNote, clbRows, clbSources, ukviCutoffs, type FourSkill,
} from '../../logic/facts';
import { clbResult } from '../../logic/requirements';

/** "A", "A and B", "A, B and C". */
function listJoin(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1] ?? ''}`;
}

const Missing = ({ what }: { what: string }) => (
  <EmptyState art={<EmptyArt kind="no-content" size={140} />} title={`${what} not available yet`} body="This table is being re-checked. Please come back soon." />
);

/* ------------------------------------------------------------------ Canada */

export function ClbPanel() {
  const rows = clbRows();
  const [bands, setBands] = useState<Record<FourSkill, number>>({ listening: 7, reading: 6, writing: 6, speaking: 6.5 });
  if (rows.length === 0) return <Missing what="The CLB table" />;
  const result = clbResult(rows, bands);
  const note = clbNote();

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full min-w-[22rem] text-[0.9375rem]">
            <caption className="sr-only">Minimum IELTS General Training band in each skill for each CLB level</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs font-semibold text-muted">
                <th scope="col" className="px-4 py-3">CLB</th>
                {FOUR_SKILLS.map((s) => (
                  <th key={s} scope="col" className="px-3 py-3 text-right">{SKILL_LABEL[s]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.clb} className={cx('border-b border-line/60 last:border-0', result.level === row.clb && 'bg-skill-soft')}>
                  <th scope="row" className="px-4 py-2 text-left font-display font-extrabold text-ink">
                    {row.clb}
                    {row.clb === rows[0]?.clb ? '+' : ''}
                  </th>
                  {FOUR_SKILLS.map((s) => (
                    <td key={s} className={cx('px-3 py-2 text-right tabular', bands[s] >= row[s] ? 'font-semibold text-ink' : 'text-faint')}>
                      {formatBand(row[s])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card tone="skill" padding="lg" className="flex flex-col gap-4">
          <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">Find your CLB</h3>
          <div className="grid grid-cols-2 gap-3">
            {FOUR_SKILLS.map((s) => (
              <HalfBandStepper key={s} label={SKILL_LABEL[s]} value={bands[s]} onChange={(v) => setBands((b) => ({ ...b, [s]: v }))} />
            ))}
          </div>
          <div className="rounded-2xl bg-surface p-4 shadow-card" aria-live="polite">
            {result.level === null ? (
              <p className="text-[0.9375rem] text-ink">Below CLB {rows[rows.length - 1]?.clb ?? 4} in {listJoin(result.limitedBy.map((s) => SKILL_LABEL[s])) || 'one skill'}.</p>
            ) : (
              <>
                <p className="text-sm font-semibold text-muted">Your level</p>
                <p className="font-display text-3xl font-extrabold text-skill-ink">CLB {result.level}</p>
                <p className="mt-1 text-sm text-muted">
                  {result.limitedBy.length > 0 ? `Your weakest skill sets the level: ${listJoin(result.limitedBy.map((s) => SKILL_LABEL[s]))}.` : 'All four skills are at the same level.'}
                </p>
              </>
            )}
          </div>
        </Card>
      </div>
      <SourceNote title="Canada: check before you apply" sources={clbSources()}>
        <ul className="list-disc space-y-1 pl-5">
          <li>Express Entry accepts IELTS General Training, not Academic.</li>
          <li>Each skill gets its own CLB. Your weakest skill sets your level.</li>
          <li>Results must be under two years old when you apply.</li>
        </ul>
        {note ? (
          <details className="mt-2 text-sm text-muted">
            <summary className="cursor-pointer font-semibold text-info-ink">The full research note</summary>
            <p className="mt-1 leading-relaxed">{note}</p>
          </details>
        ) : null}
      </SourceNote>
    </div>
  );
}

/* ------------------------------------------------------------------ Australia */

export function AustraliaPanel() {
  const levels = australiaLevels();
  if (levels.length === 0) return <Missing what="Australian levels" />;
  return (
    <div className="flex flex-col gap-6">
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {levels.map((l, i) => (
          <li key={l.level}>
            <Card padding="md" className="flex h-full gap-3">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to font-display font-extrabold text-white">{i + 1}</span>
              <div className="min-w-0">
                <p className="font-display text-base font-extrabold text-ink">{l.level} English</p>
                <p className="mt-0.5 text-[0.9375rem] text-muted">{l.requirement}</p>
                {l.points !== null && l.points > 0 ? (
                  <Badge tone="gold" size="sm" className="mt-2">+{l.points} visa points</Badge>
                ) : l.points === 0 ? (
                  <Badge tone="neutral" size="sm" className="mt-2">Visa minimum, no points</Badge>
                ) : null}
              </div>
            </Card>
          </li>
        ))}
      </ol>
      <SourceNote title="Australia: check before you apply">{learnerText(australiaNote()) ?? 'Check the Home Affairs website for the current levels.'}</SourceNote>
    </div>
  );
}

/* ------------------------------------------------------------------ CEFR */

export function CefrPanel() {
  const rows = cefrRows();
  const target = useProfile((s) => s.profile.targetBand);
  const reduce = useReducedMotion();
  const ukvi = ukviCutoffs();
  if (rows.length === 0) return <Missing what="The CEFR table" />;
  const mine = cefrFor(target, rows);
  const source = cefrSource();

  return (
    <div className="flex flex-col gap-6">
      <Card padding="lg">
        <SectionTitle as="h3" title="IELTS overall band and CEFR" subtitle={mine ? `Your target of ${formatBand(target)} is about ${mine.cefr}.` : undefined} />
        <ul className="flex flex-col gap-3">
          {rows.map((row, i) => {
            // Scale runs from band 1 to 9; "A2 and below" starts at 0 in the data, so clamp it to the left edge.
            const from = Math.max(1, Math.min(9, row.min));
            const to = Math.max(from, Math.min(9, row.max));
            const left = ((from - 1) / 8) * 100;
            const width = ((to - from) / 8) * 100;
            const isMine = mine?.cefr === row.cefr;
            const range = row.min <= 1 ? `up to ${formatBand(row.max)}` : row.min === row.max ? formatBand(row.min) : `${formatBand(row.min)} to ${formatBand(row.max)}`;
            return (
              <li key={row.cefr} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
                <span className={cx('pt-1.5 font-display text-base leading-tight font-extrabold text-balance sm:text-lg', isMine ? 'text-skill-ink' : 'text-ink')}>
                  {row.cefr}
                  {isMine ? <span className="block font-sans text-xs font-semibold text-skill-ink">your target</span> : null}
                </span>
                <div className="min-w-0">
                  <div className="relative h-9 rounded-xl bg-surface-2">
                    <motion.div
                      initial={reduce ? false : { scaleX: 0, opacity: 0 }}
                      animate={{ scaleX: 1, opacity: 1 }}
                      transition={{ delay: i * 0.06, duration: 0.45, ease: 'easeOut' }}
                      // A short range still needs room for its label: keep at least 5.5rem and never run past the right edge.
                      style={{ left: `min(${left}%, calc(100% - 5.5rem))`, width: `max(${width}%, 5.5rem)`, transformOrigin: 'left' }}
                      className={cx(
                        'absolute inset-y-0 grid place-items-center rounded-xl px-2 text-sm font-bold whitespace-nowrap tabular text-white',
                        isMine ? 'bg-linear-to-r from-skill-from to-skill-to shadow-glow' : 'bg-skill/75',
                      )}
                    >
                      {range}
                    </motion.div>
                  </div>
                  {row.note ? <p className="mt-1 text-xs leading-relaxed text-muted">{row.note}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
        <div aria-hidden="true" className="mt-2 grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
          <span />
          <div className="flex justify-between text-xs text-faint tabular">
            {[1, 3, 5, 7, 9].map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        </div>
      </Card>

      {ukvi.length > 0 ? (
        <Card tone="soft" padding="md">
          <h3 className="font-display text-base font-extrabold text-ink">UK visas use fixed cut-offs in each skill</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {ukvi.map((u) => (
              <span key={u.level} className="inline-flex items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-2">
                <span className="font-display font-extrabold text-ink">{u.level}</span>
                <span className="text-sm text-muted">= {formatBand(u.band)} in each skill</span>
              </span>
            ))}
          </div>
        </Card>
      ) : null}

      <SourceNote title="An approximate guide" sources={source ? [source] : []}>
        {cefrNote() ?? 'CEFR levels are a rough guide for the overall band only.'}
      </SourceNote>
    </div>
  );
}
