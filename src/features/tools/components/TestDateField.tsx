import { useState, type FormEvent } from 'react';
import { CalendarDays, Check } from 'lucide-react';
import { useProfile } from '@/store';
import { dayKey, daysBetween, isDayKey } from '@/lib/dates';
import { Button, Input, cx, toast } from '@/ui';

export interface TestDateFieldProps {
  submitLabel?: string;
  onSaved?: (date: string) => void;
  /** Show a "Remove date" link when a date is already set. */
  allowClear?: boolean;
  className?: string;
}

/** Why a typed date cannot be saved, or `null` when it is fine. */
export function testDateError(value: string, today: string = dayKey()): string | null {
  if (!value) return 'Pick the day of your test.';
  if (!isDayKey(value)) return 'That does not look like a date. Try the calendar.';
  if (daysBetween(today, value) < 0) return 'That day has passed. Pick today or a later day.';
  if (daysBetween(today, value) > 730) return 'That is more than two years away. Check the year.';
  return null;
}

/** Date input that saves `profile.testDate` (shared by Study plan, Test day and the hub). */
export function TestDateField({ submitLabel = 'Save date', onSaved, allowClear = false, className }: TestDateFieldProps) {
  const saved = useProfile((s) => s.profile.testDate);
  const updateProfile = useProfile((s) => s.updateProfile);
  const [value, setValue] = useState(saved ?? '');
  const [error, setError] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = testDateError(value);
    setError(problem);
    if (problem) return;
    updateProfile({ testDate: value });
    toast.success('Test date saved', { description: 'Nimbus is counting down with you.' });
    onSaved?.(value);
  };

  return (
    <form onSubmit={submit} noValidate className={cx('flex flex-col gap-3 sm:flex-row sm:items-start', className)}>
      <Input
        type="date"
        label="Test date"
        icon={CalendarDays}
        value={value}
        min={dayKey()}
        onValueChange={(v) => {
          setValue(v);
          if (error) setError(null);
        }}
        error={error ?? undefined}
        className="min-w-0 sm:max-w-xs sm:flex-1"
      />
      <div className="flex flex-wrap items-center gap-2 sm:pt-[1.875rem]">
        <Button type="submit" icon={Check}>
          {submitLabel}
        </Button>
        {allowClear && saved ? (
          <Button
            variant="ghost"
            onClick={() => {
              updateProfile({ testDate: null });
              setValue('');
              toast.info('Test date removed');
            }}
          >
            Remove date
          </Button>
        ) : null}
      </div>
    </form>
  );
}
