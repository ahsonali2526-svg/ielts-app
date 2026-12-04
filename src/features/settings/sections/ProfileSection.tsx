/**
 * Profile: name, test module, target and current band, test date, daily goal, and a way back into onboarding.
 * Every control writes straight to the profile store (which validates it); a small toast says "Saved".
 */
import { useEffect, useId, useMemo } from 'react';
import { Briefcase, CalendarDays, CalendarX2, GraduationCap, RotateCcw, Target, Timer } from 'lucide-react';
import { Mascot } from '@/graphics/art';
import { dayKey, daysUntil, formatDate } from '@/lib/dates';
import { DAILY_GOAL_OPTIONS, useProfile } from '@/store';
import { Badge, Button, Chip, Input, RadioCard, RadioCardGroup, Segmented } from '@/ui';
import { bandGapNote, goalWeekNote, goalWord, testDateNote } from '../logic/format';
import { createSaveNotifier, notifySaved } from '../logic/saved';
import type { SectionMeta } from '../logic/sections';
import { BandStepper } from '../parts/BandStepper';
import { ControlNote, SettingRow, SettingsSection } from '../parts/SettingsCard';

const MODULE_NAMES = { academic: 'Academic', general: 'General Training' } as const;

export function ProfileSection({ meta, index }: { meta: SectionMeta; index: number }) {
  const profile = useProfile((s) => s.profile);
  const updateProfile = useProfile((s) => s.updateProfile);
  const nameId = useId();
  const dateId = useId();
  const bandsId = useId();
  const goalId = useId();
  const nameSaver = useMemo(() => createSaveNotifier(800), []);
  useEffect(() => () => nameSaver.cancel(), [nameSaver]);

  const name = profile.name.trim();
  const days = daysUntil(profile.testDate);
  const gap = bandGapNote(profile.currentBand, profile.targetBand);
  const goalOptions = useMemo(() => {
    const list: number[] = [...DAILY_GOAL_OPTIONS];
    // Onboarding or an old backup may hold a goal the buttons do not offer: show it rather than select nothing.
    if (!list.includes(profile.dailyGoalMin)) list.push(profile.dailyGoalMin);
    return list.sort((a, b) => a - b).map((n) => ({ value: String(n), label: String(n) }));
  }, [profile.dailyGoalMin]);

  return (
    <SettingsSection meta={meta} index={index}>
      {/* Who Cloud Nine thinks you are, at a glance: it updates as you change the rows below. */}
      <div className="mt-3 mb-1 flex items-center gap-4 rounded-2xl bg-linear-to-br from-brand-soft to-surface-2 p-4 sm:p-5 [&+div]:border-t-0">
        <Mascot mood={name ? 'wave' : 'happy'} size={72} animated className="shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-xl font-extrabold tracking-tight text-ink">{name ? `Hi, ${name}` : 'Hi there'}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge tone="brand" icon={profile.module === 'academic' ? GraduationCap : Briefcase}>
              {MODULE_NAMES[profile.module]}
            </Badge>
            <Badge tone="good" icon={Target}>
              Aiming for {profile.targetBand.toFixed(1)}
            </Badge>
            {days !== null && days >= 0 ? (
              <Badge tone="info" icon={CalendarDays}>
                {days === 0 ? 'Test today' : `Test in ${days} day${days === 1 ? '' : 's'}`}
              </Badge>
            ) : null}
          </div>
        </div>
      </div>

      <SettingRow title="Your name" description="So Nimbus can cheer you on." htmlFor={nameId}>
        <Input
          id={nameId}
          value={profile.name}
          maxLength={40}
          autoComplete="given-name"
          placeholder="Your first name"
          onValueChange={(text) => {
            updateProfile({ name: text });
            nameSaver.schedule('Name updated');
          }}
          onBlur={() => nameSaver.flush()}
        />
      </SettingRow>

      <SettingRow stacked title="Which test?" description="Reading and Writing differ between the two. Listening and Speaking are the same.">
        <RadioCardGroup
          label="Which test?"
          value={profile.module}
          columns={2}
          onChange={(module) => {
            updateProfile({ module });
            notifySaved(`Test: ${MODULE_NAMES[module]}`);
          }}
        >
          <RadioCard value="academic" icon={GraduationCap} title="Academic" description="For university and professional study" />
          <RadioCard value="general" icon={Briefcase} title="General Training" description="For work, training and migration" />
        </RadioCardGroup>
      </SettingRow>

      <SettingRow title="Bands" titleId={bandsId} description="Where you want to be, and where you think you are now.">
        <div role="group" aria-labelledby={bandsId} className="flex flex-wrap gap-x-6 gap-y-4">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-muted">Target</p>
            <BandStepper
              label="Target band"
              value={profile.targetBand}
              onChange={(band) => {
                updateProfile({ targetBand: band });
                notifySaved(`Target band: ${band.toFixed(1)}`);
              }}
            />
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold text-muted">Now</p>
            <div className="flex flex-wrap items-center gap-2">
              <BandStepper
                label="Current band"
                value={profile.currentBand}
                startAt={Math.max(3, profile.targetBand - 1)}
                emptyText="Not sure"
                onChange={(band) => {
                  updateProfile({ currentBand: band });
                  notifySaved(`Current band: ${band.toFixed(1)}`);
                }}
              />
              <Chip
                size="sm"
                selected={profile.currentBand === null}
                onClick={() => {
                  if (profile.currentBand === null) return;
                  updateProfile({ currentBand: null });
                  notifySaved('Current band: not sure');
                }}
              >
                Not sure
              </Chip>
            </div>
          </div>
        </div>
        {gap ? <ControlNote icon={<Target />}>{gap}</ControlNote> : null}
      </SettingRow>

      <SettingRow title="Test date" description="Your plan and flashcards pace themselves to it." htmlFor={dateId}>
        <div className="flex flex-wrap items-start gap-2">
          <Input
            id={dateId}
            type="date"
            className="w-full max-w-60"
            min={dayKey()}
            value={profile.testDate ?? ''}
            onValueChange={(text) => {
              updateProfile({ testDate: text || null });
              notifySaved(text ? `Test date: ${formatDate(text, 'long')}` : 'Test date cleared');
            }}
          />
          {profile.testDate ? (
            <Button
              variant="ghost"
              icon={CalendarX2}
              onClick={() => {
                updateProfile({ testDate: null });
                notifySaved('Test date cleared');
              }}
            >
              Not booked yet
            </Button>
          ) : null}
        </div>
        <ControlNote icon={<CalendarDays />}>{testDateNote(days)}</ControlNote>
      </SettingRow>

      <SettingRow title="Daily goal" titleId={goalId} description="Minutes a day. Small and steady beats big and rare.">
        <Segmented
          label="Daily goal"
          full
          options={goalOptions}
          value={String(profile.dailyGoalMin)}
          onChange={(value) => {
            const minutes = Number(value);
            updateProfile({ dailyGoalMin: minutes });
            notifySaved(`Daily goal: ${minutes} min`);
          }}
        />
        <ControlNote icon={<Timer />}>
          {goalWord(profile.dailyGoalMin) ? <strong className="font-semibold text-ink">{goalWord(profile.dailyGoalMin)}. </strong> : null}
          {goalWeekNote(profile.dailyGoalMin)}.
        </ControlNote>
      </SettingRow>

      <SettingRow title="Placement test" description="About 15 minutes across all four skills, every part optional. Retake it to refresh your starting estimates.">
        <Button variant="outline" icon={Timer} to="/welcome?placement=1">
          {profile.placement?.date ? 'Retake the placement test' : 'Take the placement test'}
        </Button>
      </SettingRow>

      <SettingRow title="Start fresh with setup" description="Answer the welcome questions again. Your progress stays as it is.">
        <Button variant="outline" icon={RotateCcw} to="/welcome">
          Redo the welcome setup
        </Button>
      </SettingRow>
    </SettingsSection>
  );
}
