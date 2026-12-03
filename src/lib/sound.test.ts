import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useProfile } from '@/store/profile';
import { haptic, play, resetAudioForTests, soundReady, unlockAudio, type SoundName } from './sound';

/** Minimal stand-in for the Web Audio API that records what was scheduled. */
function installFakeAudio() {
  const oscillators: { type: string; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() });
  class FakeAudioContext {
    state = 'running';
    currentTime = 1;
    destination = {};
    resume = vi.fn(() => Promise.resolve());
    createGain() {
      return { gain: param(), connect: vi.fn() };
    }
    createOscillator() {
      const osc = { type: 'sine', frequency: param(), connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
      oscillators.push(osc);
      return osc;
    }
  }
  vi.stubGlobal('AudioContext', FakeAudioContext);
  return oscillators;
}

beforeEach(() => {
  resetAudioForTests();
  useProfile.getState().updateSettings({ sound: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resetAudioForTests();
});

describe('play', () => {
  it('stays silent until the user has interacted', () => {
    const oscillators = installFakeAudio();
    play('tap');
    expect(oscillators).toHaveLength(0);
    expect(soundReady()).toBe(false);
  });

  it('plays notes after the first gesture', () => {
    const oscillators = installFakeAudio();
    unlockAudio();
    expect(soundReady()).toBe(true);
    play('correct');
    expect(oscillators).toHaveLength(2);
    for (const osc of oscillators) {
      expect(osc.start).toHaveBeenCalledTimes(1);
      expect(osc.stop).toHaveBeenCalledTimes(1);
    }
  });

  it('unlocks on a real pointer event', () => {
    const oscillators = installFakeAudio();
    window.dispatchEvent(new Event('pointerdown'));
    play('tap');
    expect(oscillators).toHaveLength(1);
  });

  it('has a sound for every name', () => {
    const oscillators = installFakeAudio();
    unlockAudio();
    const names: SoundName[] = ['correct', 'wrong', 'tap', 'complete', 'levelup', 'flip', 'tick'];
    for (const name of names) {
      const before = oscillators.length;
      play(name);
      expect(oscillators.length).toBeGreaterThan(before);
    }
  });

  it('is silent when sound is switched off in settings', () => {
    const oscillators = installFakeAudio();
    unlockAudio();
    useProfile.getState().updateSettings({ sound: false });
    play('complete');
    expect(oscillators).toHaveLength(0);
    expect(soundReady()).toBe(false);
  });

  it('does nothing, quietly, when the Web Audio API is missing', () => {
    vi.stubGlobal('AudioContext', undefined);
    unlockAudio();
    expect(() => play('levelup')).not.toThrow();
    expect(soundReady()).toBe(false);
  });

  it('swallows errors thrown by the audio API', () => {
    class Broken {
      constructor() {
        throw new Error('audio device unavailable');
      }
    }
    vi.stubGlobal('AudioContext', Broken);
    unlockAudio();
    expect(() => play('correct')).not.toThrow();
  });
});

describe('audio context lifecycle', () => {
  it('replaces a context the browser has closed', () => {
    const oscillators = installFakeAudio();
    const Fake = (globalThis as unknown as { AudioContext: new () => { state: string } }).AudioContext;
    const made: { state: string }[] = [];
    vi.stubGlobal(
      'AudioContext',
      class extends Fake {
        constructor() {
          super();
          made.push(this);
        }
      },
    );
    unlockAudio();
    play('tap');
    expect(made).toHaveLength(1);
    // The browser closes it (device change, a long time in the background): the next sound builds a fresh one.
    const first = made[0];
    if (first) first.state = 'closed';
    play('tap');
    expect(made).toHaveLength(2);
    expect(oscillators).toHaveLength(2);
  });

  it('resumes a context iOS has interrupted', () => {
    installFakeAudio();
    unlockAudio();
    const resumed = vi.fn(() => Promise.resolve());
    class Interrupted {
      state = 'interrupted';
      currentTime = 0;
      destination = {};
      resume = resumed;
      createGain() {
        return { gain: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() };
      }
      createOscillator() {
        return { type: 'sine', frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
      }
    }
    vi.stubGlobal('AudioContext', Interrupted);
    resetAudioForTests();
    unlockAudio();
    expect(resumed).toHaveBeenCalled();
  });
});

describe('haptic', () => {
  it('waits for the first user gesture, like sound', () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate });
    expect(haptic('tap')).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('vibrates with a named pattern when supported', () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal('navigator', { vibrate });
    unlockAudio();
    expect(haptic('success')).toBe(true);
    expect(vibrate).toHaveBeenCalledWith([12, 40, 20]);
    haptic(25);
    expect(vibrate).toHaveBeenLastCalledWith(25);
  });

  it('returns false when vibration is unsupported, off, or throws', () => {
    vi.stubGlobal('navigator', {});
    expect(haptic()).toBe(false);
    const vibrate = vi.fn(() => {
      throw new Error('blocked');
    });
    vi.stubGlobal('navigator', { vibrate });
    unlockAudio();
    expect(haptic('tap')).toBe(false);
    expect(vibrate).toHaveBeenCalled();
    useProfile.getState().updateSettings({ sound: false });
    vibrate.mockClear();
    expect(haptic('tap')).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });
});
