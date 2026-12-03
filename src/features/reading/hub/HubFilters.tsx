import { useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { Button, FilterChips, Select, Sheet, useIsMobile } from '@/ui';
import { DIFFICULTY_LABELS, partLabel, partNoun, STATUS_LABELS, type Difficulty, type FilterChoices, type HubFilters, type Part, type SetStatus } from '../logic';

interface HubFiltersProps {
  filters: HubFilters;
  choices: FilterChoices;
  onChange: (patch: Partial<HubFilters>) => void;
  onClear: () => void;
  /** Number of switched-on filters (module aside). */
  active: number;
  results: number;
}

interface Field {
  key: 'test' | 'part' | 'difficulty' | 'status';
  label: string;
  value: string;
  options: { value: string; label: string }[];
}

const ALL = 'all';

function fieldsFor(filters: HubFilters, choices: FilterChoices): Field[] {
  const noun = partNoun(filters.module);
  return [
    {
      key: 'test',
      label: 'Test',
      value: filters.test === null ? ALL : String(filters.test),
      options: [{ value: ALL, label: 'All tests' }, ...choices.tests.map((t) => ({ value: String(t), label: `Test ${t}` }))],
    },
    {
      key: 'part',
      label: noun,
      value: filters.part === null ? ALL : String(filters.part),
      options: [{ value: ALL, label: `Any ${noun.toLowerCase()}` }, ...choices.parts.map((p) => ({ value: String(p), label: partLabel(filters.module, p) }))],
    },
    {
      key: 'difficulty',
      label: 'Level',
      value: filters.difficulty === null ? ALL : String(filters.difficulty),
      options: [{ value: ALL, label: 'Any level' }, ...choices.difficulties.map((d) => ({ value: String(d), label: DIFFICULTY_LABELS[d] }))],
    },
    {
      key: 'status',
      label: 'Status',
      value: filters.status ?? ALL,
      options: [{ value: ALL, label: 'Any status' }, ...(['new', 'started', 'done'] as const).map((s) => ({ value: s, label: STATUS_LABELS[s] }))],
    },
  ];
}

function patchFor(key: Field['key'], value: string): Partial<HubFilters> {
  if (key === 'status') return { status: value === ALL ? null : (value as SetStatus) };
  const n = value === ALL ? null : Number(value);
  if (key === 'test') return { test: n };
  if (key === 'part') return { part: n as Part | null };
  return { difficulty: n as Difficulty | null };
}

const countLabel = (n: number) => (n === 1 ? '1 passage' : `${n} passages`);

/** Test, passage or section, level and status. Inline selects on desktop; a sheet of chips on phones. */
export function HubFiltersBar({ filters, choices, onChange, onClear, active, results }: HubFiltersProps) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const fields = fieldsFor(filters, choices);
  // The question type lives in the chips above, so the sheet's own badge counts the other four.
  const sheetCount = active - (filters.type === null ? 0 : 1);

  const summary = (
    <p className="text-sm font-semibold text-muted tabular" aria-live="polite">
      {countLabel(results)}
    </p>
  );
  const clear = active ? (
    <Button variant="ghost" size="sm" icon={X} onClick={onClear}>
      Clear filters
    </Button>
  ) : null;

  if (mobile) {
    return (
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" icon={SlidersHorizontal} onClick={() => setOpen(true)} aria-haspopup="dialog">
          Filters{sheetCount ? ` (${sheetCount})` : ''}
        </Button>
        {summary}
        <span className="ml-auto">{clear}</span>
        <Sheet
          open={open}
          onClose={() => setOpen(false)}
          title="Filter passages"
          description={countLabel(results)}
          footer={
            <>
              <Button variant="outline" onClick={onClear} disabled={!active}>
                Clear all
              </Button>
              <Button onClick={() => setOpen(false)}>Show {countLabel(results)}</Button>
            </>
          }
        >
          <div className="space-y-5">
            {fields.map((field) => (
              <div key={field.key}>
                <p className="mb-1 text-sm font-bold text-ink">{field.label}</p>
                <FilterChips<string> wrap size="sm" label={field.label} options={field.options} value={field.value} onChange={(v) => onChange(patchFor(field.key, v))} />
              </div>
            ))}
          </div>
        </Sheet>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {fields.map((field) => (
        <Select<string>
          key={field.key}
          aria-label={field.label}
          options={field.options}
          value={field.value}
          onValueChange={(v) => onChange(patchFor(field.key, v))}
          className="w-44"
        />
      ))}
      <div className="ml-auto flex items-center gap-2">
        {summary}
        {clear}
      </div>
    </div>
  );
}
