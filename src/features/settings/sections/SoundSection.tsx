/**
 * Sound and voice: sound effects, the accent and speed of read-aloud voices (with a "Test the voice" button and
 * the number of English voices on this device), and a microphone check for speaking practice.
 */
import { useEffect, useId, useMemo, useState } from 'react';
import { AudioLines, Gauge, Globe2, Square, Volume2, VolumeX } from 'lucide-react';
import { accentLabel, useSpeak } from '@/engine/audio';
import { ACCENTS } from '@/content/constants';
import { describeVoice, isTtsSupported, loadVoices, onVoicesChanged, type Accent } from '@/lib/speech';
import { play } from '@/lib/sound';
import { TTS_RATE_MAX, TTS_RATE_MIN, useProfile } from '@/store';
import { Badge, Button, Select, Skeleton, Slider, Switch } from '@/ui';
import { countByAccent, rateText, rateWord, voiceCountText } from '../logic/format';
import { createSaveNotifier, notifySaved } from '../logic/saved';
import type { SectionMeta } from '../logic/sections';
import { MicCheck } from '../parts/MicCheck';
import { ControlNote, Panel, SettingRow, SettingsSection } from '../parts/SettingsCard';

type AccentSetting = 'auto' | Accent;

/** One short, test-like line per accent (place names and numbers are what learners need to catch). */
const SAMPLE: Record<AccentSetting, string> = {
  auto: 'Welcome to Cloud Nine. The next bus to the museum leaves at a quarter past nine.',
  british: 'The library on Mill Road opens at half past nine on Saturdays.',
  australian: 'The ferry to Manly leaves from wharf three every twenty minutes.',
  american: 'Your appointment is on Thursday, the fourteenth, at ten thirty.',
  canadian: 'The tour of the old harbour starts at the visitor centre at noon.',
  'new-zealand': 'The walking track is about twelve kilometres and takes four hours.',
  irish: 'The tickets are fifteen euro each, or forty for a family of four.',
};

interface VoiceInventory {
  loading: boolean;
  total: number;
  byAccent: Partial<Record<Accent, number>>;
}

/** English voices on this device, kept fresh when the browser adds voices late (Edge's online voices). */
function useVoiceInventory(): VoiceInventory {
  const [supported] = useState(isTtsSupported);
  const [state, setState] = useState<VoiceInventory>({ loading: supported, total: 0, byAccent: {} });
  useEffect(() => {
    if (!supported) return;
    let alive = true;
    const take = (voices: SpeechSynthesisVoice[]) => {
      if (!alive) return;
      const described = voices.map((v) => {
        try {
          return describeVoice(v);
        } catch {
          return { accent: null };
        }
      });
      const counted = countByAccent<Accent>(described);
      setState({ loading: false, total: counted.total, byAccent: counted.byAccent });
    };
    loadVoices()
      .then(take)
      .catch(() => take([]));
    const off = onVoicesChanged((voices) => take(voices.filter((v) => /^en/i.test(v.lang))));
    return () => {
      alive = false;
      off();
    };
  }, [supported]);
  return state;
}

export function SoundSection({ meta, index }: { meta: SectionMeta; index: number }) {
  const settings = useProfile((s) => s.settings);
  const updateSettings = useProfile((s) => s.updateSettings);
  const accentId = useId();
  const { speak, stop, speaking, supported, error } = useSpeak();
  const voices = useVoiceInventory();
  const rateSaver = useMemo(() => createSaveNotifier(600), []);
  useEffect(() => () => rateSaver.cancel(), [rateSaver]);

  const accentOptions = useMemo(
    () => [
      { value: 'auto' as AccentSetting, label: 'Mix, as in the test' },
      ...ACCENTS.map((a) => {
        const n = voices.byAccent[a] ?? 0;
        return { value: a as AccentSetting, label: voices.loading || !supported ? accentLabel(a) : `${accentLabel(a)} (${n === 0 ? 'no voice, nearest used' : `${n} voice${n === 1 ? '' : 's'}`})` };
      }),
    ],
    [voices, supported],
  );

  const testVoice = () => {
    if (speaking) {
      stop();
      return;
    }
    const accent = settings.ttsAccent === 'auto' ? undefined : settings.ttsAccent;
    void speak(SAMPLE[settings.ttsAccent], accent ? { accent } : undefined);
  };

  const accentsFound = (Object.entries(voices.byAccent) as [Accent, number][]).filter(([, n]) => n > 0);

  return (
    <SettingsSection meta={meta} index={index}>
      <SettingRow title="Sound effects" description="Little chimes for right answers, level-ups and flips.">
        <Switch
          checked={settings.sound}
          label={settings.sound ? 'On' : 'Off'}
          onChange={(on) => {
            updateSettings({ sound: on });
            if (on) play('correct');
            notifySaved(on ? 'Sound effects on' : 'Sound effects off');
          }}
        />
        <ControlNote icon={settings.sound ? <Volume2 /> : <VolumeX />}>
          {settings.sound ? 'Voices and recordings always play, whatever this says.' : 'Quiet mode. Voices and recordings still play.'}
        </ControlNote>
      </SettingRow>

      <SettingRow title="Preferred accent" description="The test uses many English accents. Pick one to focus on, or keep the mix." htmlFor={accentId}>
        <Select<AccentSetting>
          id={accentId}
          options={accentOptions}
          value={settings.ttsAccent}
          onValueChange={(value) => {
            updateSettings({ ttsAccent: value });
            notifySaved(value === 'auto' ? 'Accent: mix, as in the test' : `Accent: ${accentLabel(value)}`);
          }}
        />
        <ControlNote icon={<Globe2 />}>
          {settings.ttsAccent === 'auto'
            ? 'Each speaker keeps the accent of the script. Most recordings are British or Australian.'
            : `Speakers use a ${accentLabel(settings.ttsAccent)} voice where your device has one.`}
        </ControlNote>
      </SettingRow>

      <SettingRow title="Speech speed" description="Slow it down to catch every word, then build up to test speed.">
        <Slider
          label={<span className="text-sm font-semibold text-muted">{rateWord(settings.ttsRate)}</span>}
          value={settings.ttsRate}
          min={TTS_RATE_MIN}
          max={TTS_RATE_MAX}
          step={0.05}
          format={rateText}
          minLabel="Slower"
          maxLabel="Faster"
          onChange={(rate) => {
            updateSettings({ ttsRate: rate });
            rateSaver.schedule(`Speech speed: ${rateText(rate)}`);
          }}
          onPointerUp={() => rateSaver.flush()}
          onBlur={() => rateSaver.flush()}
        />
      </SettingRow>

      <SettingRow stacked title="Test the voice" description="Hear your accent and speed together.">
        <Panel className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <span
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-2xl bg-skill-soft text-skill-ink"
          >
            <AudioLines className={speaking ? 'size-6 animate-pulse' : 'size-6'} />
          </span>
          <div className="min-w-0 flex-1">
            {voices.loading ? (
              <Skeleton variant="text" width="12rem" />
            ) : (
              <p className="font-display font-bold text-ink">{supported ? voiceCountText(voices.total) : 'Read aloud is not available in this browser'}</p>
            )}
            {!voices.loading && accentsFound.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {accentsFound.map(([accent, n]) => (
                  <Badge key={accent} size="sm" tone="neutral">
                    {accentLabel(accent)} {n}
                  </Badge>
                ))}
              </div>
            ) : null}
            {!voices.loading && supported && voices.total === 0 ? (
              <p className="mt-1 text-sm text-muted">Your browser may still read aloud with its default voice. Try the button.</p>
            ) : null}
            {error ? <p className="mt-1 text-sm text-bad-ink">{error.message}</p> : null}
          </div>
          <Button variant="soft" icon={speaking ? Square : Volume2} disabled={!supported} onClick={testVoice} className="shrink-0">
            {speaking ? 'Stop' : 'Test the voice'}
          </Button>
        </Panel>
        <ControlNote icon={<Gauge />}>Speed now: {rateText(settings.ttsRate)}. The real test speaks at a natural pace.</ControlNote>
      </SettingRow>

      <SettingRow title="Microphone" description="For speaking practice. Check it before your first recording.">
        <MicCheck />
      </SettingRow>
    </SettingsSection>
  );
}
