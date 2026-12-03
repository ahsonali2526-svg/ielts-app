/**
 * Appearance: theme (with live miniature previews), text size and motion. The shell applies each change to
 * `<html>` at once, so the whole page around the card changes as the learner picks.
 */
import { useId } from 'react';
import { Sparkles, Type, Wind } from 'lucide-react';
import { useProfile, type Settings } from '@/store';
import { cx, Segmented, useReducedMotion } from '@/ui';
import { notifySaved } from '../logic/saved';
import type { SectionMeta } from '../logic/sections';
import { ControlNote, SettingRow, SettingsSection } from '../parts/SettingsCard';
import { ThemeSwatch, type ThemeChoice } from '../parts/ThemeSwatch';

const THEMES: readonly { choice: ThemeChoice; label: string; hint: string }[] = [
  { choice: 'system', label: 'Auto', hint: 'Matches your device' },
  { choice: 'light', label: 'Light', hint: 'Bright dawn sky' },
  { choice: 'dark', label: 'Dark', hint: 'Calm night sky' },
];

const THEME_NAMES: Record<ThemeChoice, string> = { system: 'Auto (matches your device)', light: 'Light', dark: 'Dark' };

const SCALES: readonly { value: '1' | '1.1' | '1.2'; label: string; scale: Settings['fontScale']; word: string }[] = [
  { value: '1', label: 'Standard', scale: 1, word: 'Standard' },
  { value: '1.1', label: 'Large', scale: 1.1, word: 'Large' },
  { value: '1.2', label: 'Larger', scale: 1.2, word: 'Larger' },
];

const MOTIONS: readonly { value: Settings['motion']; label: string }[] = [
  { value: 'system', label: 'Auto' },
  { value: 'full', label: 'Full' },
  { value: 'reduce', label: 'Reduced' },
];

const MOTION_NOTES: Record<Settings['motion'], string> = {
  system: 'Follows your device setting for reduced motion.',
  full: 'Clouds drift, cards pop and confetti flies.',
  reduce: 'Calm and still: no confetti, no sliding. Everything else works the same.',
};

export function AppearanceSection({ meta, index }: { meta: SectionMeta; index: number }) {
  const theme = useProfile((s) => s.settings.theme);
  const fontScale = useProfile((s) => s.settings.fontScale);
  const motion = useProfile((s) => s.settings.motion);
  const updateSettings = useProfile((s) => s.updateSettings);
  const reduce = useReducedMotion();
  const themeName = useId();
  const themeTitle = useId();
  const scale = SCALES.find((s) => s.scale === fontScale) ?? SCALES[0];

  return (
    <SettingsSection meta={meta} index={index}>
      <SettingRow stacked title="Theme" titleId={themeTitle} description="Pick a sky. The whole app changes as you tap.">
        <div role="radiogroup" aria-labelledby={themeTitle} className="grid grid-cols-3 gap-2.5 sm:gap-4">
          {THEMES.map((t) => (
            <ThemeSwatch
              key={t.choice}
              choice={t.choice}
              label={t.label}
              hint={t.hint}
              name={themeName}
              checked={theme === t.choice}
              onSelect={(choice) => {
                updateSettings({ theme: choice });
                notifySaved(`Theme: ${THEME_NAMES[choice]}`);
              }}
            />
          ))}
        </div>
      </SettingRow>

      <SettingRow title="Text size" description="Bigger text for long passages and small screens.">
        <Segmented
          label="Text size"
          full
          options={SCALES.map((s) => ({ value: s.value, label: s.label }))}
          value={scale?.value ?? '1'}
          onChange={(value) => {
            const next = SCALES.find((s) => s.value === value);
            if (!next) return;
            updateSettings({ fontScale: next.scale });
            notifySaved(`Text size: ${next.word}`);
          }}
        />
        {/* A sample line that grows with the setting, so the change is visible right here. */}
        <div className="mt-3 rounded-2xl border border-line bg-surface-2 px-4 py-3">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-faint">
            <Type aria-hidden="true" className="size-3.5" /> Preview
          </p>
          <p className="mt-1 text-ink">
            The museum <strong className="font-semibold">reopened in 2019</strong> after a long renovation.
          </p>
        </div>
      </SettingRow>

      <SettingRow title="Motion" description="Animations and celebrations.">
        <Segmented
          label="Motion"
          full
          options={MOTIONS}
          value={motion}
          onChange={(value) => {
            updateSettings({ motion: value });
            notifySaved(`Motion: ${MOTIONS.find((m) => m.value === value)?.label ?? value}`);
          }}
        />
        <ControlNote icon={reduce ? <Wind /> : <Sparkles className={cx(!reduce && 'animate-pulse')} />}>{MOTION_NOTES[motion]}</ControlNote>
      </SettingRow>
    </SettingsSection>
  );
}
