/**
 * Recorded audio: manifest lookups, the script session (sequencing, pause and resume, seek, speed, errors) and
 * phrase playback, on a fake audio element.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stopSpeaking } from '../tts';
import { findRecordedPhrase, findRecordedScript, parseManifest, type AudioManifest } from './manifest';
import { hash64, phraseKey, phraseSentences, scriptKey } from './keys';
import { playRecordedPhrase } from './phrase';
import { RecordedScriptSession } from './session';
import { FakeAudio, installFakeAudio, uninstallFakeAudio } from './testing';

const SPEAKERS = [
  { id: 'A', gender: 'female', accent: 'british' },
  { id: 'B', gender: 'male', accent: 'australian' },
];
const TURNS = [
  { speaker: 'A', text: 'Good afternoon.' },
  { speaker: 'B', text: 'Hello, I would like to book a course.' },
  { speaker: 'A', text: 'Of course.' },
];
const SCENARIO = 'You will hear a phone call.';
const CLIPS = [
  { url: 'audio/c/n.ogg', ms: 2000 },
  { url: 'audio/c/0.ogg', ms: 1000 },
  { url: 'audio/c/1.ogg', ms: 3000 },
  { url: 'audio/c/2.ogg', ms: 1000 },
];

const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  installFakeAudio();
});

afterEach(() => {
  vi.useRealTimers();
  uninstallFakeAudio();
});

function session(extra: Partial<ConstructorParameters<typeof RecordedScriptSession>[0]> = {}) {
  const events = { turns: [] as number[], states: [] as string[], ends: 0, errors: [] as string[], progress: [] as number[] };
  const s = new RecordedScriptSession({
    turns: TURNS,
    narrator: SCENARIO,
    clips: CLIPS,
    onTurn: (i) => events.turns.push(i),
    onState: (st) => events.states.push(st),
    onEnd: () => (events.ends += 1),
    onError: (e) => events.errors.push(e.code),
    onProgress: (p) => events.progress.push(p),
    ...extra,
  });
  return { s, events, audio: () => FakeAudio.last() };
}

describe('keys', () => {
  it('hashes stably and splits lines into sentences', () => {
    expect(hash64('')).toBe('cbf29ce484222325');
    expect(hash64('a')).toBe('af63dc4c8601ec8c');
    expect(phraseSentences('Good morning. My name is Nimbus, and I am here.  Could you tell me? "Yes!" Then 3 more.')).toEqual([
      'Good morning.',
      'My name is Nimbus, and I am here.',
      'Could you tell me?',
      '"Yes!"',
      'Then 3 more.',
    ]);
    expect(phraseSentences('It costs 2.50 a day. ok. fine')).toEqual(['It costs 2.50 a day. ok. fine']);
    expect(phraseKey('Hello  there.')).toBe(phraseKey(' Hello there. '));
    const key = scriptKey({ scenario: SCENARIO, speakers: SPEAKERS, script: TURNS });
    expect(scriptKey({ scenario: SCENARIO, speakers: SPEAKERS, script: TURNS.map((t) => ({ ...t })) })).toBe(key);
    expect(scriptKey({ scenario: SCENARIO, speakers: [SPEAKERS[0]!, { ...SPEAKERS[1]!, gender: 'female' }], script: TURNS })).not.toBe(key);
  });
});

describe('manifest', () => {
  const manifest: AudioManifest = {
    v: 1,
    base: 'c/',
    voices: { cori: { accent: 'british', gender: 'female' }, aus: { accent: 'australian', gender: 'male' } },
    scripts: {
      [scriptKey({ scenario: SCENARIO, speakers: SPEAKERS, script: TURNS })]: {
        voices: { narrator: 'cori', A: 'cori', B: 'aus' },
        clips: [['n.ogg', 2000], ['0.ogg', 1000], ['1.ogg', 3000], ['2.ogg', 1000]],
      },
    },
    phrases: { [phraseKey('Good morning.')]: ['gm.ogg', 900], [phraseKey('How are you?')]: ['hay.ogg', 1100] },
  };

  it('rejects files that are not a manifest or point outside the app', () => {
    expect(parseManifest(null)).toBeNull();
    expect(parseManifest({ v: 2 })).toBeNull();
    expect(parseManifest({ ...manifest, base: 'https://example.com/' })).toBeNull();
    expect(parseManifest({ ...manifest, base: '../x/' })).toBeNull();
    expect(parseManifest(manifest)).toBe(manifest);
  });

  it('finds a script only with exactly the same words, with relative clip URLs', () => {
    const found = findRecordedScript(manifest, { scenario: SCENARIO, speakers: SPEAKERS, script: TURNS });
    expect(found?.clips).toEqual(CLIPS);
    expect(found?.voices.B).toEqual({ accent: 'australian', gender: 'male' });
    expect(findRecordedScript(manifest, { scenario: SCENARIO, speakers: SPEAKERS, script: TURNS.slice(1) })).toBeNull();
    expect(findRecordedScript(manifest, { scenario: 'Other.', speakers: SPEAKERS, script: TURNS })).toBeNull();
    expect(findRecordedScript(null, { scenario: SCENARIO, speakers: SPEAKERS, script: TURNS })).toBeNull();
  });

  it('finds a phrase only when every sentence was recorded', () => {
    expect(findRecordedPhrase(manifest, 'Good morning. How are you?')).toEqual([
      { url: 'audio/c/gm.ogg', ms: 900 },
      { url: 'audio/c/hay.ogg', ms: 1100 },
    ]);
    expect(findRecordedPhrase(manifest, 'Good morning. Who are you?')).toBeNull();
    expect(findRecordedPhrase(manifest, '')).toBeNull();
  });
});

describe('RecordedScriptSession', () => {
  it('plays every clip in order with the turn gaps, then ends', async () => {
    const { s, events, audio } = session();
    expect(s.estimatedSeconds).toBe(Math.round((2000 + 1000 + 3000 + 1000 + 900 + 480 + 480) / 1000));
    s.play();
    await flush();
    const a = audio();
    expect(a?.played).toEqual(['audio/c/n.ogg']);
    expect(events.turns).toEqual([-1]);
    expect(s.state).toBe('playing');

    a?.finish();
    expect(events.turns).toEqual([-1]); // waits the narrator gap first
    await vi.advanceTimersByTimeAsync(900);
    expect(events.turns).toEqual([-1, 0]);
    expect(a?.played.at(-1)).toBe('audio/c/0.ogg');

    a?.finish();
    await vi.advanceTimersByTimeAsync(480);
    a?.finish();
    await vi.advanceTimersByTimeAsync(480);
    expect(events.turns).toEqual([-1, 0, 1, 2]);
    a?.finish();
    expect(s.state).toBe('ended');
    expect(events.ends).toBe(1);
    expect(s.progress).toBe(1);
    expect(FakeAudio.instances).toHaveLength(1); // one element for the whole script
  });

  it('moves progress through a turn with the clip and lines up with the turns', async () => {
    const { s, audio } = session({ narrator: null, clips: CLIPS.slice(1) });
    s.play();
    await flush();
    const a = audio()!;
    a.duration = 1;
    a.currentTime = 0.5;
    const total = TURNS.reduce((n, t) => n + t.text.length, 0);
    expect(s.progress).toBeCloseTo((TURNS[0]!.text.length * 0.5) / total, 5);
    a.finish();
    expect(s.progress).toBeCloseTo(TURNS[0]!.text.length / total, 5);
  });

  it('pauses and resumes at the same place, and changes speed at once with the pitch kept', async () => {
    const { s, events, audio } = session();
    s.play();
    await flush();
    const a = audio()!;
    a.currentTime = 1.25;
    s.pause();
    expect(a.paused).toBe(true);
    expect(s.state).toBe('paused');
    a.currentTime = 0; // an element can lose its place while paused
    s.resume();
    await flush();
    expect(a.currentTime).toBe(1.25);
    expect(a.played).toEqual(['audio/c/n.ogg', 'audio/c/n.ogg']);
    s.setRate(1.2);
    expect(a.playbackRate).toBe(1.2);
    expect(a.preservesPitch).toBe(true);
    expect(events.states).toEqual(['playing', 'paused', 'playing']);
  });

  it('seeks to a turn while playing or paused, and stop rewinds to the start', async () => {
    const { s, events, audio } = session();
    s.seekTo(1);
    expect(events.turns).toEqual([1]);
    expect(s.state).toBe('idle');
    s.play();
    await flush();
    expect(audio()?.played).toEqual(['audio/c/1.ogg']);
    s.seekTo(0);
    await flush();
    expect(audio()?.played.at(-1)).toBe('audio/c/0.ogg');
    expect(audio()?.currentTime).toBe(0);
    s.stop();
    expect(s.state).toBe('idle');
    expect(s.currentTurn).toBe(-1);
    expect(audio()?.paused).toBe(true);
  });

  it('reports a blocked start and a clip that cannot play, and pauses', async () => {
    const { s, events } = session();
    installFakeAudio();
    s.play();
    FakeAudio.last()!.nextPlay = 'NotAllowedError';
    s.stop();
    s.play();
    await flush();
    expect(events.errors).toEqual(['not-allowed']);
    expect(s.state).toBe('paused');

    s.play();
    await flush();
    FakeAudio.last()!.fail();
    expect(events.errors).toEqual(['not-allowed', 'failed']);
    expect(s.state).toBe('paused');
  });

  it('gives way when other speech starts, and destroy releases the element', async () => {
    const { s, audio } = session();
    s.play();
    await flush();
    stopSpeaking();
    expect(s.state).toBe('paused');
    expect(audio()?.paused).toBe(true);
    s.destroy();
    expect(audio()?.src).toBe('');
    s.play();
    expect(s.state).toBe('idle');
  });
});

describe('playRecordedPhrase', () => {
  it('plays sentence clips in order and resolves when done', async () => {
    const onEnd = vi.fn();
    const handle = playRecordedPhrase([{ url: 'a.ogg', ms: 500 }, { url: 'b.ogg', ms: 500 }], { rate: 0.8, onEnd });
    await flush();
    const a = FakeAudio.last()!;
    expect(a.played).toEqual(['a.ogg']);
    expect(a.playbackRate).toBe(0.8);
    a.finish();
    await vi.advanceTimersByTimeAsync(400);
    expect(a.played).toEqual(['a.ogg', 'b.ogg']);
    a.finish();
    await expect(handle.done).resolves.toBe('ended');
    expect(onEnd).toHaveBeenCalledWith('ended');
  });

  it('can be cancelled, and is cancelled by other speech', async () => {
    const first = playRecordedPhrase([{ url: 'a.ogg', ms: 500 }]);
    first.cancel();
    await expect(first.done).resolves.toBe('cancelled');
    const second = playRecordedPhrase([{ url: 'a.ogg', ms: 500 }]);
    stopSpeaking();
    await expect(second.done).resolves.toBe('cancelled');
  });

  it('reports a clip that cannot play', async () => {
    const onError = vi.fn();
    const handle = playRecordedPhrase([{ url: 'a.ogg', ms: 500 }], { onError });
    FakeAudio.last()!.fail();
    await expect(handle.done).resolves.toBe('error');
    expect(onError.mock.calls[0]?.[0]?.code).toBe('failed');
  });
});
