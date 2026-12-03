/**
 * SpeakButton and useSpeak on the fake speech engine, plus the unsupported browser.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installSpeech, uninstallSpeech, type FakeSynth } from '@/lib/speech/testing';
import { useProfile } from '@/store';
import { SpeakButton, defaultLabel } from '../SpeakButton';
import { useSpeak } from '../useSpeak';
import { SoundCheck, SOUND_CHECK_TEXT } from '../parts/SoundCheck';
import { VOICES } from './fixtures';

let synth: FakeSynth;
let clock = Date.now();
const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  clock += 10_000_000;
  vi.useFakeTimers({ now: clock });
  synth = installSpeech();
  synth.setVoices(VOICES);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  uninstallSpeech();
  useProfile.getState().updateSettings({ ttsRate: 1, ttsAccent: 'auto' });
});

describe('SpeakButton', () => {
  it('says the word in the asked accent, shows that it is speaking, and settles', async () => {
    render(<SpeakButton text="analyse" accent="american" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Listen to “analyse”' }));
    expect(synth.texts).toEqual(['analyse']);
    expect(synth.spoken[0]?.voice?.name).toBe('Samantha');
    expect(screen.getByRole('button', { name: 'Stop. Listen to “analyse”' }).dataset.speaking).toBe('true');
    await flush(2000);
    expect(screen.getByRole('button', { name: 'Listen to “analyse”' }).dataset.speaking).toBeUndefined();
  });

  it('stops on a second press and on unmount', async () => {
    const view = render(<SpeakButton text="A rather longer example sentence to read aloud. It has two parts." label="Listen to the example" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Listen to the example' }));
    await flush(20);
    const cancels = synth.cancels;
    fireEvent.click(screen.getByRole('button', { name: 'Stop. Listen to the example' }));
    expect(synth.cancels).toBeGreaterThan(cancels);
    await flush(100);
    fireEvent.click(screen.getByRole('button', { name: 'Listen to the example' }));
    await flush(20);
    const before = synth.cancels;
    view.unmount();
    expect(synth.cancels).toBeGreaterThan(before);
  });

  it('follows the learner’s speed setting', async () => {
    useProfile.getState().updateSettings({ ttsRate: 0.8 });
    render(<SpeakButton text="schedule" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Listen to “schedule”' }));
    expect(synth.spoken[0]?.rate).toBeCloseTo(0.8, 5);
  });

  it('stays visible but inert, with an explanation, where speech is unsupported', () => {
    uninstallSpeech();
    render(<SpeakButton text="analyse" />);
    const button = screen.getByRole('button', { name: 'Listen to “analyse”' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    expect(button.dataset.speaking).toBeUndefined();
  });

  it('can hide itself where speech is unsupported', () => {
    uninstallSpeech();
    const { container } = render(<SpeakButton text="analyse" hideWhenUnsupported />);
    expect(container.innerHTML).toBe('');
  });

  it('labels short words by name and long text generically', () => {
    expect(defaultLabel('ubiquitous')).toBe('Listen to “ubiquitous”');
    expect(defaultLabel('It was late. We left.')).toBe('Listen');
    expect(defaultLabel('a'.repeat(40))).toBe('Listen');
  });
});

describe('useSpeak', () => {
  function Harness({ onDone }: { onDone: (outcome: string) => void }) {
    const { speak, speaking, supported, error } = useSpeak();
    return (
      <div>
        <button type="button" onClick={() => void speak('Hello there.').then(onDone)}>
          Say it
        </button>
        <span>{speaking ? 'speaking' : 'quiet'}</span>
        <span>{supported ? 'supported' : 'unsupported'}</span>
        <span>{error ? error.code : 'no error'}</span>
      </div>
    );
  }

  it('resolves with the outcome and exposes a friendly error when the engine fails', async () => {
    const onDone = vi.fn();
    synth.behaviour = () => ({ error: 'synthesis-failed' });
    render(<Harness onDone={onDone} />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Say it' }));
    expect(screen.getByText('speaking')).toBeTruthy();
    await flush(20_000);
    expect(screen.getByText('quiet')).toBeTruthy();
    expect(screen.getByText('no-audio')).toBeTruthy();
    expect(onDone).toHaveBeenCalledWith('error');
  });

  it('reports unsupported without throwing', async () => {
    uninstallSpeech();
    const onDone = vi.fn();
    render(<Harness onDone={onDone} />);
    expect(screen.getByText('unsupported')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Say it' }));
    await flush();
    expect(onDone).toHaveBeenCalledWith('unsupported');
    expect(screen.getByText('quiet')).toBeTruthy();
  });
});

describe('SoundCheck', () => {
  it('keeps its accessible name when it shows only the icon on narrow cards', async () => {
    render(<SoundCheck compact iconOnlyWhenNarrow />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Sound check' }));
    expect(synth.texts).toEqual([SOUND_CHECK_TEXT]);
    expect(screen.getByRole('button', { name: 'Stop check' })).toBeTruthy();
  });
});
