import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { BadgeCheck, Briefcase, CalendarCheck, CalendarX, ExternalLink, FileText, GraduationCap, MapPin, Plane, TriangleAlert, type LucideIcon } from 'lucide-react';
import { EmptyArt } from '@/graphics/art';
import { BandBadge, Badge, Button, Card, EmptyState, FilterChips, SearchInput, useReducedMotion } from '@/ui';
import { checkedLabel, isWebLink, linkHost, sourceParts, type Requirement } from '../../logic/facts';
import { PURPOSES, countriesOf, filterRequirements, headlineOf, purposeOf, type Purpose } from '../../logic/requirements';

const PURPOSE_ICON: Record<Purpose, LucideIcon> = { study: GraduationCap, work: Briefcase, migration: Plane };
type All = 'all';

/** Searchable, filterable cards over the requirement rows of facts.json. */
export function RequirementList({ rows }: { rows: readonly Requirement[] }) {
  const [purpose, setPurpose] = useState<Purpose | All>('all');
  const [country, setCountry] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [typed, setTyped] = useState('');

  const byPurpose = useMemo(() => filterRequirements(rows, { purpose: purpose === 'all' ? null : purpose }), [rows, purpose]);
  const countries = useMemo(() => countriesOf(byPurpose), [byPurpose]);
  const shown = useMemo(
    () => filterRequirements(rows, { purpose: purpose === 'all' ? null : purpose, country: country === 'all' ? null : country, query }),
    [rows, purpose, country, query],
  );
  const purposeCount = (p: Purpose) => rows.filter((r) => purposeOf(r) === p).length;
  const clear = () => {
    setPurpose('all');
    setCountry('all');
    setQuery('');
    setTyped('');
  };

  return (
    <div className="flex flex-col gap-4">
      <SearchInput size="lg" label="Search requirements" placeholder={`Search ${rows.length} requirements, e.g. nursing or Oxford`} value={typed} onChange={setTyped} onSearch={(v) => setQuery(v.trim())} />
      <FilterChips<Purpose | All>
        bleed
        label="Purpose"
        value={purpose}
        onChange={(v) => {
          setPurpose(v);
          setCountry('all');
        }}
        options={[{ value: 'all', label: 'Everything', count: rows.length }, ...PURPOSES.map((p) => ({ value: p.value, label: p.label, icon: PURPOSE_ICON[p.value], count: purposeCount(p.value) }))]}
      />
      {countries.length > 1 ? (
        <FilterChips<string>
          bleed
          size="sm"
          label="Country"
          value={country}
          onChange={setCountry}
          options={[{ value: 'all', label: 'All countries' }, ...countries.map((c) => ({ value: c.country, label: c.country, count: c.count }))]}
        />
      ) : null}

      <p className="text-sm text-muted" aria-live="polite">
        {shown.length === rows.length ? `Showing all ${rows.length}` : `${shown.length} of ${rows.length} match`}
      </p>

      {shown.length === 0 ? (
        <EmptyState
          art={<EmptyArt kind="no-results" size={150} />}
          title="Nothing matches"
          body="Try fewer words, or clear the filters to see everything."
          action={<Button variant="outline" onClick={clear}>Clear filters</Button>}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {shown.map((row, i) => (
            <RequirementCard key={`${row.purpose}-${row.country}-${i}`} row={row} index={i} />
          ))}
        </ul>
      )}
    </div>
  );
}

function RequirementCard({ row, index }: { row: Requirement; index: number }) {
  const reduce = useReducedMotion();
  const head = headlineOf(row.typical);
  const purpose = purposeOf(row);
  const Icon = PURPOSE_ICON[purpose];
  const { url, title } = sourceParts(row.source);
  const web = url && isWebLink(url) ? url : null;
  const Checked = row.checkedOn ? CalendarCheck : CalendarX;
  return (
    <motion.li initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * 0.03 }}>
      <Card padding="md" className="flex h-full flex-col gap-3">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-skill-soft text-skill-ink">
            <Icon className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-pretty font-display text-base font-extrabold leading-snug tracking-tight text-ink">{row.purpose}</h3>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted">
              <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
              {row.country}
            </p>
            {row.testType ? (
              <p className="mt-0.5 flex items-start gap-1 text-sm text-muted">
                <FileText aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                <span className="text-pretty">{row.testType}</span>
              </p>
            ) : null}
          </div>
          {head && head.kind !== 'clb' ? <BandBadge band={head.band} size="md" /> : null}
          {head && head.kind === 'clb' ? <Badge tone="skill">CLB {head.level}</Badge> : null}
        </div>
        <p className="rounded-2xl bg-surface-2 px-3.5 py-2.5 font-display text-[0.9375rem] font-bold text-ink">{row.typical}</p>
        {row.notes ? <p className="text-pretty text-sm leading-relaxed text-muted">{row.notes}</p> : null}
        <div className="flex flex-col gap-1 text-xs text-muted">
          <p className="flex items-center gap-1.5">
            <Checked aria-hidden="true" className="size-3.5 shrink-0" />
            <span className={row.checkedOn ? 'font-semibold text-ink' : undefined}>{checkedLabel(row.checkedOn)}</span>
          </p>
          {web && title ? <p className="text-pretty">Source: {title}</p> : null}
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          {row.confidence === 'high' ? (
            <Badge tone="good" size="sm" icon={BadgeCheck}>
              Checked on the official page
            </Badge>
          ) : (
            <Badge tone="warn" size="sm" icon={TriangleAlert}>
              {row.confidence === 'medium' ? 'Check the official page' : 'Typical figure: check first'}
            </Badge>
          )}
          {web ? (
            <a href={web} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-skill-ink underline decoration-skill/40 underline-offset-4 hover:decoration-skill">
              {linkHost(web)}
              <ExternalLink aria-hidden="true" className="size-3.5" />
              <span className="sr-only">{title ? `, ${title}` : ''} (opens in a new tab)</span>
            </a>
          ) : null}
        </div>
      </Card>
    </motion.li>
  );
}
