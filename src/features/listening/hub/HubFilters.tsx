/**
 * Hub filters: test, part, question type and status. The state lives in the URL (see logic/catalogue), so the
 * back button and shared links keep the learner's choice.
 */
import { X } from 'lucide-react';
import type { QuestionType } from '@/content';
import { QUESTION_TYPE_META } from '@/engine/questions';
import { Button, FilterChips, Segmented, Select } from '@/ui';
import { activeFilterCount, PART_META, type HubFilters as Filters, type PartNo, type StatusFilter } from '../logic/catalogue';

export interface HubFiltersProps {
  filters: Filters;
  onChange: (next: Filters) => void;
  tests: readonly number[];
  types: readonly { type: QuestionType; count: number }[];
  shown: number;
  total: number;
}

type TestValue = 'all' | `t${number}`;
type PartValue = 'all' | `p${PartNo}`;
type TypeValue = 'all' | QuestionType;

export function HubFilters({ filters, onChange, tests, types, shown, total }: HubFiltersProps) {
  const active = activeFilterCount(filters);
  const testOptions: { value: TestValue; label: string }[] = [{ value: 'all', label: 'All tests' }, ...tests.map((t) => ({ value: `t${t}` as const, label: `Test ${t}` }))];
  const partOptions: { value: PartValue; label: string }[] = [
    { value: 'all', label: 'All parts' },
    ...([1, 2, 3, 4] as const).map((p) => ({ value: `p${p}` as const, label: `${PART_META[p].label} · ${PART_META[p].short}` })),
  ];
  const typeOptions: { value: TypeValue; label: string }[] = [
    { value: 'all', label: 'All question types' },
    ...types.map((t) => ({ value: t.type, label: `${QUESTION_TYPE_META[t.type].label} (${t.count})` })),
  ];

  return (
    <section aria-label="Filter recordings" className="mb-6 flex flex-col gap-2 sm:mb-8 sm:gap-3">
      {tests.length > 1 ? (
        <FilterChips<TestValue>
          label="Test"
          bleed
          options={testOptions}
          value={filters.test === null ? 'all' : `t${filters.test}`}
          onChange={(v) => onChange({ ...filters, test: v === 'all' ? null : Number(v.slice(1)) })}
        />
      ) : null}
      <FilterChips<PartValue>
        label="Part"
        bleed
        options={partOptions}
        value={filters.part === null ? 'all' : `p${filters.part}`}
        onChange={(v) => onChange({ ...filters, part: v === 'all' ? null : (Number(v.slice(1)) as PartNo) })}
      />
      <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Select<TypeValue>
          aria-label="Question type"
          options={typeOptions}
          value={filters.type ?? 'all'}
          onValueChange={(v) => onChange({ ...filters, type: v === 'all' ? null : v })}
          className="sm:w-72"
        />
        <Segmented<StatusFilter>
          label="Status"
          options={[
            { value: 'all', label: 'All' },
            { value: 'new', label: 'New' },
            { value: 'done', label: 'Done' },
          ]}
          value={filters.status}
          onChange={(status) => onChange({ ...filters, status })}
        />
        <p className="text-sm text-muted sm:ml-auto" aria-live="polite">
          {shown === total ? `${total} recordings` : `${shown} of ${total} recordings`}
        </p>
        {active > 0 ? (
          <Button variant="ghost" size="sm" icon={X} onClick={() => onChange({ test: null, part: null, type: null, status: 'all' })} className="self-start sm:self-auto">
            Clear filters
          </Button>
        ) : null}
      </div>
    </section>
  );
}
