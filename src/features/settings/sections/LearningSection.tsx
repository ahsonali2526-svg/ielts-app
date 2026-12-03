/**
 * Learning: how many new flashcards a day (with what that pace means for the whole word bank) and hints.
 */
import { useEffect, useMemo } from 'react';
import { CalendarClock, Lightbulb, LightbulbOff, Sprout } from 'lucide-react';
import { manifest } from '@/content';
import { newLeftToday, useProfile, useSrs } from '@/store';
import { Chip, Slider, Switch } from '@/ui';
import { newWordsText, wordBankNote } from '../logic/format';
import { createSaveNotifier, notifySaved } from '../logic/saved';
import type { SectionMeta } from '../logic/sections';
import { ControlNote, SettingRow, SettingsSection } from '../parts/SettingsCard';

const PRESETS = [5, 10, 15, 20] as const;
const MAX_NEW = 50;

function bankSize(): number {
  const value = manifest.counts?.vocabItems;
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function LearningSection({ meta, index }: { meta: SectionMeta; index: number }) {
  const newPerDay = useSrs((s) => s.newPerDay);
  const log = useSrs((s) => s.log);
  const setNewPerDay = useSrs((s) => s.setNewPerDay);
  const hints = useProfile((s) => s.settings.hints);
  const updateSettings = useProfile((s) => s.updateSettings);
  const saver = useMemo(() => createSaveNotifier(600), []);
  useEffect(() => () => saver.cancel(), [saver]);
  const left = newLeftToday(log, newPerDay);
  const bank = bankSize();

  const choose = (n: number) => {
    if (n === newPerDay) return;
    setNewPerDay(n);
    notifySaved(`New words: ${newWordsText(n)}`);
  };

  return (
    <SettingsSection meta={meta} index={index}>
      <SettingRow title="New words per day" description="Reviews of words you have met always come first.">
        <Slider
          label={<span className="text-sm font-semibold text-muted">New words</span>}
          value={newPerDay}
          min={0}
          max={MAX_NEW}
          step={1}
          format={newWordsText}
          minLabel="Pause"
          maxLabel={`${MAX_NEW}`}
          onChange={(n) => {
            setNewPerDay(n);
            saver.schedule(`New words: ${newWordsText(n)}`);
          }}
          onPointerUp={() => saver.flush()}
          onBlur={() => saver.flush()}
        />
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Quick picks">
          {PRESETS.map((n) => (
            <Chip key={n} size="sm" selected={newPerDay === n} onClick={() => choose(n)}>
              {n} a day
            </Chip>
          ))}
        </div>
        <ControlNote icon={<Sprout />}>{wordBankNote(newPerDay, bank)}</ControlNote>
        {newPerDay > 0 ? (
          <ControlNote icon={<CalendarClock />}>
            {left === 0 ? 'You have met all of today’s new words. More tomorrow.' : `${left} new word${left === 1 ? '' : 's'} left for today.`}
          </ControlNote>
        ) : null}
      </SettingRow>

      <SettingRow title="Hints" description="A nudge before the answer: the first letter, a clue or the paragraph to look in.">
        <Switch
          checked={hints}
          label={hints ? 'On' : 'Off'}
          onChange={(on) => {
            updateSettings({ hints: on });
            notifySaved(on ? 'Hints on' : 'Hints off');
          }}
        />
        <ControlNote icon={hints ? <Lightbulb /> : <LightbulbOff />}>
          {hints ? 'Hint buttons show in practice. Mock tests never give hints, like the real test.' : 'Exam feel: no hint buttons anywhere.'}
        </ControlNote>
      </SettingRow>
    </SettingsSection>
  );
}
