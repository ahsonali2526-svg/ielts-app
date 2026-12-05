/**
 * ScriptPlayer and SpeakButton with recordings shipped in the app: the recording is chosen over the device's voices
 * (even when the device has none), keeps every control, and falls back to the device's voices if it cannot play.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installSpeech, uninstallSpeech, type FakeSynth } from '@/lib/speech/testing';
import { phraseKey, resetAudioManifest, scriptKey, type AudioManifest } from '@/lib/speech/recorded';
import { FakeAudio, installFakeAudio, uninstallFakeAudio } from '@/lib/speech/recorded/testing';
import { useProfile } from '@/store';
import { ScriptPlayer } from '../ScriptPlayer';
import { SpeakButton } from '../SpeakButton';
import { SCENARIO, SPEAKERS, TURNS, VOICES } from './fixtures';

let clock = Date.now();
const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

const MANIFEST: AudioManifest = {
  v: 1,
  base: 'c/',
  voices: { cori: { accent: 'british', gender: 'female' }, p232: { accent: 'british', gender: 'male' }, p326: { accent: 'australian', gender: 'male' } },
  scripts: {
    [scriptKey({ scenario: SCENARIO, speakers: SPEAKERS, script: TURNS })]: {
      voices: { narrator: 'cori', A: 'p232', B: 'p326' },
      clips: [['n.ogg', 20000], ['t0.ogg', 20000], ['t1.ogg', 30000], ['t2.ogg', 30000], ['t3.ogg', 20000]],
    },
  },
  phrases: { [phraseKey('What kind of work do you do?')]: ['q.ogg', 1500] },
};

/** Let the current clip reach its end, then wait out the gap before the next one. */
async function finishClip(): Promise<void> {
  act(() => FakeAudio.last()?.finish());
  await flush(1000);
}

beforeEach(() => {
  clock += 10_000_000;
  vi.useFakeTimers({ now: clock });
  document.documentElement.dataset.motion = 'reduce';
  installFakeAudio();
  resetAudioManifest(MANIFEST);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  uninstallSpeech();
  uninstallFakeAudio();
  resetAudioManifest();
  delete document.documentElement.dataset.motion;
  useProfile.getState().updateSettings({ ttsRate: 1, ttsAccent: 'auto' });
});

describe('ScriptPlayer with a recording', () => {
  it('plays the recording in exam mode on a device with no speech at all', async () => {
    const onTurn = vi.fn();
    const onEnded = vi.fn();
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="exam" onTurn={onTurn} onEnded={onEnded} />);
    await flush();
    expect(screen.queryByText('This browser cannot play the recording')).toBeNull();
    expect(screen.getByText('Ready when you are')).toBeTruthy();
    expect(screen.getAllByText(/About 2 min/).length).toBeGreaterThan(0); // the recording's real length, not an estimate

    fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
    await flush();
    expect(FakeAudio.last()?.played).toEqual(['audio/c/n.ogg']);
    expect(screen.getByText('Listen carefully')).toBeTruthy();
    for (let i = 0; i < 5; i += 1) await finishClip();
    expect(onTurn.mock.calls.map((c) => c[0])).toEqual([-1, 0, 1, 2, 3]);
    expect(FakeAudio.last()?.played).toEqual(['audio/c/n.ogg', 'audio/c/t0.ogg', 'audio/c/t1.ogg', 'audio/c/t2.ogg', 'audio/c/t3.ogg']);
    expect(onEnded).toHaveBeenCalledTimes(1);
    expect(screen.getByText('That is the end of the recording')).toBeTruthy();
  });

  it('never says "No English voice" when the recording exists', async () => {
    const synth = installSpeech();
    synth.setVoices([]); // an engine that lists no voice, like the learner's phone
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="practice" />);
    await flush(15_000);
    expect(screen.queryByText(/No English voice/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await flush();
    expect(FakeAudio.last()?.played).toEqual(['audio/c/n.ogg']);
    expect(synth.spoken).toHaveLength(0);
  });

  it('keeps the practice controls: speed, next turn, pause and resume, voice labels', async () => {
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="practice" />);
    await flush();
    expect(screen.getByText('British voice')).toBeTruthy(); // the narrator's
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await flush();
    const audio = FakeAudio.last()!;

    fireEvent.click(screen.getByRole('radio', { name: '1.2x' }));
    await flush();
    expect(audio.playbackRate).toBe(1.2);
    expect(audio.preservesPitch).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Next turn' }));
    await flush();
    expect(audio.played.at(-1)).toBe('audio/c/t0.ogg');
    fireEvent.click(screen.getByRole('button', { name: 'Next turn' }));
    await flush();
    expect(audio.played.at(-1)).toBe('audio/c/t1.ogg');
    expect(screen.getByText('Australian voice')).toBeTruthy();

    audio.currentTime = 0.7;
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await flush();
    expect(audio.paused).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await flush();
    expect(audio.paused).toBe(false);
    expect(audio.currentTime).toBe(0.7);
  });

  it('reads the rest aloud with the device voices when the recording cannot play', async () => {
    const synth = installSpeech();
    synth.setVoices(VOICES);
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="exam" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
    await flush();
    await finishClip(); // narrator
    act(() => FakeAudio.last()?.fail());
    await flush();
    expect(screen.getByText(/could not be played here/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Carry on' }));
    await flush();
    expect(synth.texts[0]).toBe(TURNS[0]?.text); // from the turn that failed, not from the top
  });

  it('uses the device voices for a script that was not recorded', async () => {
    const synth = installSpeech();
    synth.setVoices(VOICES);
    const other = TURNS.map((t, i) => (i === 0 ? { ...t, text: 'Good morning, arts centre.' } : t));
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={other} mode="exam" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
    expect(synth.texts[0]).toBe(SCENARIO);
    expect(FakeAudio.instances.filter((a) => a.played.length > 0)).toHaveLength(0);
  });
});

describe('SpeakButton with recorded lines', () => {
  it('plays a recorded examiner question, and uses the device voice for anything else', async () => {
    const synth = installSpeech();
    synth.setVoices(VOICES);
    render(
      <>
        <SpeakButton text="What kind of work do you do?" label="Hear the examiner" />
        <SpeakButton text="Something nobody recorded." label="Other" />
      </>,
    );
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Hear the examiner' }));
    await flush();
    expect(FakeAudio.last()?.played).toEqual(['audio/c/q.ogg']);
    expect(synth.spoken).toHaveLength(0);
    act(() => FakeAudio.last()?.finish());
    await flush();

    fireEvent.click(screen.getByRole('button', { name: 'Other' }));
    expect(synth.texts).toEqual(['Something nobody recorded.']);
  });
});
