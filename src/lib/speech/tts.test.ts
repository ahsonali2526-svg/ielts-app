import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeVoice, installSpeech, setHidden, uninstallSpeech, type FakeSynth, type FakeUtterance } from './testing';
import { chunkText, normaliseForSpeech } from './text';
import type { ScriptState, ScriptTurn, TtsError } from './tts';
import type { SpeakerVoice } from './voices';

let synth: FakeSynth;
let tts: typeof import('./tts');
let voicesMod: typeof import('./voices');

const flush = (ms: number) => vi.advanceTimersByTimeAsync(ms);

const LONG =
  'Welcome to the Riverside Leisure Centre. My name is Priya and I will be showing you around this morning. ' +
  'We will start in the main hall, which was rebuilt two years ago after the flood. After that we will visit the ' +
  'pool, the climbing wall and finally the cafe on the first floor. Please keep your visitor badge with you at ' +
  'all times. If you have any questions, do ask as we go along!';

beforeEach(async () => {
  vi.resetModules(); // fresh module state: voice cache, ownership, cancel clock
  vi.useFakeTimers();
  synth = installSpeech();
  tts = await import('./tts');
  voicesMod = await import('./voices');
});

afterEach(() => {
  setHidden(false);
  vi.useRealTimers();
  uninstallSpeech();
});

/* ------------------------------------------------------------------ speak */

describe('speak', () => {
  it('speaks a short text at once (inside the user gesture) and settles when it ends', async () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();
    const handle = tts.speak('Hello there.', { onStart, onEnd });
    expect(synth.texts).toEqual(['Hello there.']);
    expect(tts.isSpeaking()).toBe(true);
    await flush(1000);
    await expect(handle.done).resolves.toBe('ended');
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith('ended');
    expect(tts.isSpeaking()).toBe(false);
  });

  it('applies voice, rate, pitch and volume, and clamps silly values', async () => {
    const voice = fakeVoice('Daniel', 'en_GB');
    tts.speak('One.', { voice, rate: 0.8, pitch: 1.2, volume: 0.5 });
    const first = synth.spoken[0] as FakeUtterance;
    expect(first.voice).toBe(voice);
    expect(first.lang).toBe('en-GB');
    expect([first.rate, first.pitch, first.volume]).toEqual([0.8, 1.2, 0.5]);
    await flush(2000);

    tts.speak('Two.', { rate: 99, pitch: -4, volume: 7, lang: 'en-AU' });
    await flush(100);
    const second = synth.spoken[1] as FakeUtterance;
    expect(second.voice).toBeNull();
    expect(second.lang).toBe('en-AU');
    expect([second.rate, second.pitch, second.volume]).toEqual([2, 0, 1]);
  });

  it('feeds a long text to the engine one sentence-sized chunk at a time, in order', async () => {
    const handle = tts.speak(LONG);
    const expected = chunkText(normaliseForSpeech(LONG), 180);
    expect(expected.length).toBeGreaterThan(2);
    expect(synth.texts).toEqual([expected[0]]); // only the first chunk is queued
    expect(synth.pending).toBe(false);
    await flush(60_000);
    await expect(handle.done).resolves.toBe('ended');
    expect(synth.texts).toEqual(expected);
    for (const text of synth.texts) expect(text.length).toBeLessThanOrEqual(180);
  });

  it('uses shorter chunks at slow rates', async () => {
    tts.speak(LONG, { rate: 0.7 });
    await flush(120_000);
    expect(synth.texts.length).toBeGreaterThan(chunkText(LONG, 180).length);
    for (const text of synth.texts) expect(text.length).toBeLessThanOrEqual(126);
  });

  it('prepares the text for speech unless told it is raw', async () => {
    tts.speak("That's H-A-R-T-L-E-Y.");
    await flush(5000);
    tts.speak('B-B-C', { raw: true });
    await flush(5000);
    expect(synth.texts).toEqual(["That's H, A, R, T, L, E, Y.", 'B-B-C']);
  });

  it('resolves without speaking for empty text', async () => {
    const onEnd = vi.fn();
    const handle = tts.speak('   ', { onEnd });
    await expect(handle.done).resolves.toBe('ended');
    expect(synth.spoken).toHaveLength(0);
    expect(onEnd).toHaveBeenCalledWith('ended');
  });

  it('cancel() silences the engine and no later chunk is spoken', async () => {
    const onEnd = vi.fn();
    const handle = tts.speak(LONG, { onEnd });
    await flush(300);
    handle.cancel();
    await expect(handle.done).resolves.toBe('cancelled');
    expect(synth.cancels).toBeGreaterThanOrEqual(1);
    expect(synth.speaking).toBe(false);
    const count = synth.spoken.length;
    await flush(60_000);
    expect(synth.spoken).toHaveLength(count);
    expect(onEnd).toHaveBeenCalledTimes(1);
    handle.cancel(); // harmless twice
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('a new speak() interrupts the one before, after a short settle gap', async () => {
    const first = tts.speak(LONG);
    await flush(200);
    const second = tts.speak('Second.');
    await expect(first.done).resolves.toBe('cancelled');
    expect(synth.texts).not.toContain('Second.'); // not straight after cancel(): Chrome would swallow it
    await flush(70);
    expect(synth.texts[synth.texts.length - 1]).toBe('Second.');
    await flush(2000);
    await expect(second.done).resolves.toBe('ended');
    expect(synth.spoken).toHaveLength(2);
  });

  it('never throws on an unsupported browser: typed result instead', async () => {
    uninstallSpeech();
    expect(tts.isTtsSupported()).toBe(false);
    const errors: TtsError[] = [];
    const onEnd = vi.fn();
    const handle = tts.speak('Hello', { onError: (e) => errors.push(e), onEnd });
    await expect(handle.done).resolves.toBe('unsupported');
    expect(errors.map((e) => e.code)).toEqual(['unsupported']);
    expect(errors[0]?.message).toMatch(/transcript/);
    expect(onEnd).toHaveBeenCalledWith('unsupported');
    expect(() => tts.stopSpeaking()).not.toThrow();
    expect(() => tts.primeTts()).not.toThrow();
  });

  it('recovers when the engine never fires "end" (Chrome long-utterance bug)', async () => {
    synth.behaviour = (_u, index) => (index === 0 ? 'no-end' : 'normal');
    const onError = vi.fn();
    const handle = tts.speak(LONG, { onError });
    const expected = chunkText(LONG, 180);
    await flush(3000);
    expect(synth.spoken).toHaveLength(1); // audio "finished" long ago but no event came
    await flush(40_000);
    expect(synth.spoken.length).toBeGreaterThan(1); // the watchdog moved on
    expect(synth.cancels).toBeGreaterThanOrEqual(1); // and cleared the stuck queue first
    await flush(60_000);
    await expect(handle.done).resolves.toBe('ended');
    expect(synth.texts).toEqual(expected);
    expect(onError).not.toHaveBeenCalled();
  });

  it('does not let the watchdog cut off a voice that is slow but alive', async () => {
    synth.msPerChar = 250; // four times slower than estimated
    synth.boundaries = true;
    const text = 'This voice speaks very slowly indeed but it keeps sending word events all the way to the end.';
    const handle = tts.speak(text);
    await flush(text.length * 250 + 5000);
    await expect(handle.done).resolves.toBe('ended');
    expect(synth.spoken).toHaveLength(1);
    expect(synth.cancels).toBe(0);
  });

  it('retries a silently dropped utterance on the default voice, then reports no-audio', async () => {
    synth.behaviour = () => 'silent';
    const voice = fakeVoice('Google UK English Female', 'en-GB', { remote: true });
    const errors: TtsError[] = [];
    const handle = tts.speak('Is anybody there?', { voice, onError: (e) => errors.push(e) });
    await flush(6100);
    expect(synth.spoken).toHaveLength(2);
    expect(synth.spoken[0]?.voice).toBe(voice);
    expect(synth.spoken[1]?.voice).toBeNull();
    expect(synth.spoken[1]?.text).toBe('Is anybody there?');
    await flush(6100);
    await expect(handle.done).resolves.toBe('error');
    expect(errors.map((e) => e.code)).toEqual(['no-audio']);
    // The voice that failed is avoided from now on.
    const fallback = fakeVoice('Microsoft Zira - English (United States)', 'en-US');
    expect(voicesMod.pickVoice([voice, fallback], { accent: 'british', gender: 'female', online: true })).toBe(fallback);
  });

  it('falls back to the default voice when the chosen voice errors, and carries on', async () => {
    synth.behaviour = (u) => (u.voice ? { error: 'voice-unavailable' } : 'normal');
    const onError = vi.fn();
    const handle = tts.speak('First sentence here. Second sentence here.', { voice: fakeVoice('Broken', 'en-GB'), onError });
    await flush(5000);
    await expect(handle.done).resolves.toBe('ended');
    expect(synth.spoken.map((u) => u.voice?.name ?? null)).toEqual(['Broken', null]);
    expect(onError).not.toHaveBeenCalled();
  });

  it('reports no-audio when there are no voices at all (headless Chrome answers synthesis-failed)', async () => {
    synth.behaviour = () => ({ error: 'synthesis-failed' });
    const errors: TtsError[] = [];
    const handle = tts.speak('Hello.', { onError: (e) => errors.push(e) });
    await flush(100);
    await expect(handle.done).resolves.toBe('error');
    expect(errors).toEqual([expect.objectContaining({ code: 'no-audio', detail: 'synthesis-failed' })]);
    expect(synth.spoken).toHaveLength(1);
  });

  it('reports not-allowed (no user gesture yet) without retrying', async () => {
    synth.behaviour = () => ({ error: 'not-allowed' });
    const errors: TtsError[] = [];
    const handle = tts.speak('Hello.', { voice: fakeVoice('Daniel', 'en-GB'), onError: (e) => errors.push(e) });
    await flush(100);
    await expect(handle.done).resolves.toBe('error');
    expect(errors.map((e) => e.code)).toEqual(['not-allowed']);
    expect(synth.spoken).toHaveLength(1);
  });

  it('treats a cancel from outside as cancelled, not as an error', async () => {
    const onError = vi.fn();
    const handle = tts.speak(LONG, { onError });
    await flush(100);
    synth.cancel(); // some other script, or the browser
    await flush(10);
    await expect(handle.done).resolves.toBe('cancelled');
    expect(onError).not.toHaveBeenCalled();
    await flush(30_000);
    expect(synth.spoken).toHaveLength(1);
  });

  it('reports word boundaries as progress through the whole text', async () => {
    synth.boundaries = true;
    const seen: { progress: number; chunkIndex: number; chunkCount: number }[] = [];
    const handle = tts.speak(LONG, { onBoundary: (b) => seen.push(b) });
    await flush(60_000);
    await handle.done;
    const chunks = chunkText(LONG, 180).length;
    expect(seen.length).toBeGreaterThan(40);
    expect(seen[0]?.progress).toBe(0);
    expect(seen[seen.length - 1]?.progress).toBeGreaterThan(0.95);
    expect(seen.every((b, i) => i === 0 || b.progress >= (seen[i - 1]?.progress ?? 0))).toBe(true);
    expect(seen.every((b) => b.chunkCount === chunks)).toBe(true);
    expect(seen[seen.length - 1]?.chunkIndex).toBe(chunks - 1);
  });

  it('nudges remote Google voices on long chunks, and nobody else', async () => {
    synth.msPerChar = 80; // a 170-character chunk lasts about 14 seconds
    const sentence = `${'The council has agreed to build a new library beside the station next year, '.repeat(2)}which is good news.`;
    tts.speak(sentence, { voice: fakeVoice('Google UK English Female', 'en-GB', { remote: true }) });
    await flush(20_000);
    expect(synth.pauses).toBeGreaterThanOrEqual(1);
    expect(synth.resumes).toBe(synth.pauses);
    const nudges = synth.pauses;
    tts.speak(sentence, { voice: fakeVoice('Daniel', 'en-GB') });
    await flush(20_000);
    expect(synth.pauses).toBe(nudges);
  });

  it('waits out a frozen background tab instead of skipping text, then says the lost piece again', async () => {
    const handle = tts.speak('One sentence that the phone interrupts.');
    await flush(50);
    synth.loseCurrent(); // the OS suspends speech: no end event
    setHidden(true);
    await flush(120_000);
    expect(synth.spoken).toHaveLength(1); // nothing skipped, nothing repeated while hidden
    setHidden(false);
    await flush(600);
    expect(synth.texts).toEqual(['One sentence that the phone interrupts.', 'One sentence that the phone interrupts.']);
    await flush(2000);
    await expect(handle.done).resolves.toBe('ended');
  });

  it('stopSpeaking() cancels whatever is playing', async () => {
    const handle = tts.speak(LONG);
    await flush(100);
    tts.stopSpeaking();
    await expect(handle.done).resolves.toBe('cancelled');
    expect(synth.speaking).toBe(false);
    expect(tts.isSpeaking()).toBe(false);
  });

  it('primeTts() unlocks the engine once with a silent utterance', () => {
    tts.primeTts();
    tts.primeTts();
    expect(synth.spoken).toHaveLength(1);
    expect(synth.spoken[0]?.volume).toBe(0);
  });

  it('a callback that throws does not break playback', async () => {
    const handle = tts.speak('First sentence here. Second one.', {
      onStart: () => {
        throw new Error('boom');
      },
    });
    await flush(5000);
    await expect(handle.done).resolves.toBe('ended');
  });
});

/* ------------------------------------------------------------------ ScriptSession */

describe('ScriptSession', () => {
  const vA = fakeVoice('Microsoft Sonia Online (Natural) - English (United Kingdom)', 'en-GB', { remote: true });
  const vB = fakeVoice('Microsoft William Online (Natural) - English (Australia)', 'en-AU', { remote: true });
  const vN = fakeVoice('Microsoft Ryan Online (Natural) - English (United Kingdom)', 'en-GB', { remote: true });
  const voices: Record<string, SpeakerVoice> = {
    A: { voice: vA, pitch: 1, rate: 1, shared: false },
    B: { voice: vB, pitch: 0.9, rate: 1.05, shared: false },
    narrator: { voice: vN, pitch: 1, rate: 0.97, shared: false },
  };
  const turns: ScriptTurn[] = [
    { speaker: 'A', text: 'Good morning, Riverside Sports Centre.' },
    { speaker: 'B', text: 'Hi, I would like to join the gym. My surname is H-A-R-T.' },
    { speaker: 'B', text: 'Is there a student discount?' },
    { speaker: 'A', text: 'Yes, there is. It is ten per cent.' },
  ];
  const INTRO = 'You will hear a student phoning a sports centre.';
  const SPOKEN = ['Good morning, Riverside Sports Centre.', 'Hi, I would like to join the gym. My surname is H, A, R, T.', 'Is there a student discount?', 'Yes, there is. It is ten per cent.'];

  function watch(session: InstanceType<typeof tts.ScriptSession>) {
    const log = { states: [] as ScriptState[], turns: [] as number[], progress: [] as number[], ends: 0, errors: [] as TtsError[] };
    session.on('state', (s) => log.states.push(s));
    session.on('turn', (i) => log.turns.push(i));
    session.on('progress', (p) => log.progress.push(p));
    session.on('end', () => {
      log.ends += 1;
    });
    session.on('error', (e) => log.errors.push(e));
    return log;
  }

  it('plays the narrator then every turn in order, each in its own voice', async () => {
    const session = new tts.ScriptSession({ turns, voices, narrator: INTRO, rate: 0.9 });
    const log = watch(session);
    expect(session.state).toBe('idle');
    expect(session.turnCount).toBe(4);
    expect(session.hasNarrator).toBe(true);
    expect(session.estimatedSeconds).toBeGreaterThan(8);

    session.play();
    expect(session.state).toBe('playing');
    expect(session.currentTurn).toBe(-1);
    expect(synth.texts).toEqual([INTRO]); // spoken synchronously, inside the click
    await flush(60_000);

    expect(session.state).toBe('ended');
    expect(synth.texts).toEqual([INTRO, ...SPOKEN]);
    expect(synth.spoken.map((u) => u.voice)).toEqual([vN, vA, vB, vB, vA]);
    expect(synth.spoken.map((u) => u.pitch)).toEqual([1, 1, 0.9, 0.9, 1]);
    expect(synth.spoken.map((u) => Math.round(u.rate * 1000) / 1000)).toEqual([0.873, 0.9, 0.945, 0.945, 0.9]);
    expect(log.states).toEqual(['playing', 'ended']);
    expect(log.turns).toEqual([-1, 0, 1, 2, 3]);
    expect(log.ends).toBe(1);
    expect(log.errors).toEqual([]);
    expect(log.progress[log.progress.length - 1]).toBe(1);
    expect(log.progress.every((p, i) => i === 0 || p >= (log.progress[i - 1] ?? 0))).toBe(true);
    expect(log.progress.length).toBeGreaterThan(8); // smooth, not one jump per turn
    expect(session.progress).toBe(1);
    expect(tts.isSpeaking()).toBe(false);
  });

  it('accepts callbacks in the options as well as on()', async () => {
    const onTurn = vi.fn();
    const onState = vi.fn();
    const onEnd = vi.fn();
    const onProgress = vi.fn();
    const session = tts.createScriptSession({ turns, onTurn, onState, onEnd, onProgress });
    const extra = vi.fn();
    const off = session.on('turn', extra);
    off();
    session.play();
    await flush(60_000);
    expect(onTurn.mock.calls.map((c) => c[0])).toEqual([0, 1, 2, 3]);
    expect(onTurn.mock.calls[1]?.[1]).toEqual(turns[1]);
    expect(onState.mock.calls.map((c) => c[0])).toEqual(['playing', 'ended']);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalled();
    expect(extra).not.toHaveBeenCalled(); // unsubscribed before anything played
    expect(synth.spoken.every((u) => u.voice === null && u.lang === 'en-GB')).toBe(true);
  });

  it('leaves a longer gap when the speaker changes than within one speaker', async () => {
    const at: number[] = [];
    const speak = synth.speak.bind(synth);
    synth.speak = (u) => {
      at.push(Date.now());
      speak(u);
    };
    const session = new tts.ScriptSession({ turns, narrator: INTRO, gaps: { sameSpeaker: 200, speakerChange: 500, afterNarrator: 900 } });
    session.play();
    await flush(60_000);
    const ended = (i: number) => (at[i] ?? 0) + 10 + (synth.spoken[i]?.text.length ?? 0) * synth.msPerChar;
    expect((at[1] ?? 0) - ended(0)).toBe(900); // narrator -> A
    expect((at[2] ?? 0) - ended(1)).toBe(500); // A -> B
    expect((at[3] ?? 0) - ended(2)).toBe(200); // B -> B
    expect((at[4] ?? 0) - ended(3)).toBe(500); // B -> A
  });

  it('pause() stops speech at once; resume() repeats the interrupted sentence and carries on', async () => {
    const session = new tts.ScriptSession({ turns, voices });
    const log = watch(session);
    session.play();
    await flush(1100); // turn 0 done, gap done, into turn 1
    expect(session.currentTurn).toBe(1);
    const before = synth.spoken.length;

    session.pause();
    expect(session.state).toBe('paused');
    expect(synth.speaking).toBe(false);
    expect(tts.isSpeaking()).toBe(false);
    await flush(30_000);
    expect(synth.spoken).toHaveLength(before); // silent while paused
    expect(session.state).toBe('paused');

    session.resume();
    expect(session.state).toBe('playing');
    await flush(60_000);
    expect(session.state).toBe('ended');
    expect(synth.texts).toEqual([SPOKEN[0], SPOKEN[1], SPOKEN[1], SPOKEN[2], SPOKEN[3]]);
    expect(log.turns).toEqual([0, 1, 2, 3]); // the resumed turn is not announced twice
    expect(log.states).toEqual(['playing', 'paused', 'playing', 'ended']);
    expect(log.ends).toBe(1);
  });

  it('resumes from the word it reached when the voice reports word boundaries', async () => {
    synth.boundaries = true;
    const session = new tts.ScriptSession({ turns: [{ speaker: 'A', text: 'The quick brown fox jumps over the lazy dog near the river bank today.' }] });
    session.play();
    await flush(400);
    const paused = session.progress;
    session.pause();
    expect(session.progress).toBeLessThanOrEqual(paused);
    expect(session.progress).toBeGreaterThan(0.3);
    session.play(); // play() resumes too
    await flush(100);
    const rest = synth.texts[1] ?? '';
    expect(rest.length).toBeGreaterThan(5);
    expect(rest.length).toBeLessThan(50);
    expect('The quick brown fox jumps over the lazy dog near the river bank today.'.endsWith(rest)).toBe(true);
    expect(rest).toMatch(/^[a-z]+ /); // starts on a whole word
    await flush(10_000);
    expect(session.state).toBe('ended');
    expect(synth.spoken).toHaveLength(2);
  });

  it('pausing in the gap between turns resumes with the next turn', async () => {
    const session = new tts.ScriptSession({ turns, gaps: { speakerChange: 2000 } });
    const log = watch(session);
    session.play();
    await flush(10 + (SPOKEN[0] ?? '').length * 10 + 500); // turn 0 finished, half way through the gap
    expect(synth.spoken).toHaveLength(1);
    session.pause();
    await flush(10_000);
    expect(synth.spoken).toHaveLength(1);
    session.resume();
    await flush(100);
    expect(synth.texts).toEqual([SPOKEN[0], SPOKEN[1]]);
    expect(log.turns).toEqual([0, 1]);
  });

  it('seekTo() jumps while playing and keeps playing', async () => {
    const session = new tts.ScriptSession({ turns, narrator: INTRO });
    const log = watch(session);
    session.play();
    await flush(100);
    session.seekTo(3);
    expect(session.state).toBe('playing');
    expect(session.currentTurn).toBe(3);
    await flush(60_000);
    expect(synth.texts).toEqual([INTRO, SPOKEN[3]]);
    expect(log.turns).toEqual([-1, 3]);
    expect(session.state).toBe('ended');
  });

  it('seekTo() while idle, paused or ended moves the playhead without speaking', async () => {
    const session = new tts.ScriptSession({ turns, narrator: INTRO });
    const log = watch(session);
    session.seekTo(2);
    expect(session.state).toBe('idle');
    expect(session.currentTurn).toBe(2);
    expect(log.turns).toEqual([2]);
    expect(session.progress).toBeGreaterThan(0.5);
    expect(synth.spoken).toHaveLength(0);

    session.play();
    await flush(60_000);
    expect(synth.texts).toEqual([SPOKEN[2], SPOKEN[3]]);
    expect(session.state).toBe('ended');

    session.seekTo(-1); // back to the introduction
    expect(session.state).toBe('paused');
    expect(session.currentTurn).toBe(-1);
    expect(session.progress).toBe(0);
    session.seekTo(99); // clamped to the last turn
    expect(session.currentTurn).toBe(3);
    session.seekTo(-99);
    expect(session.currentTurn).toBe(-1);
    session.resume();
    await flush(60_000);
    expect(synth.texts.slice(2)).toEqual([INTRO, ...SPOKEN]);
  });

  it('stop() silences everything and rewinds; play() starts again from the top', async () => {
    const session = new tts.ScriptSession({ turns, narrator: INTRO });
    const log = watch(session);
    session.play();
    await flush(1500);
    expect(session.progress).toBeGreaterThan(0);
    session.stop();
    expect(session.state).toBe('idle');
    expect(session.progress).toBe(0);
    expect(session.currentTurn).toBe(-1);
    expect(synth.speaking).toBe(false);
    const count = synth.spoken.length;
    await flush(60_000);
    expect(synth.spoken).toHaveLength(count); // nothing left running
    expect(log.ends).toBe(0);

    session.play();
    await flush(60_000);
    expect(synth.texts.slice(count)).toEqual([INTRO, ...SPOKEN]);
    expect(log.ends).toBe(1);
    expect(log.turns.slice(-5)).toEqual([-1, 0, 1, 2, 3]);
  });

  it('play() after the end replays from the beginning', async () => {
    const session = new tts.ScriptSession({ turns });
    const log = watch(session);
    session.play();
    await flush(60_000);
    session.play();
    expect(session.progress).toBeLessThan(0.2);
    await flush(60_000);
    expect(synth.texts).toEqual([...SPOKEN, ...SPOKEN]);
    expect(log.ends).toBe(2);
    expect(log.turns).toEqual([0, 1, 2, 3, 0, 1, 2, 3]);
  });

  it('setRate() applies from the next sentence when the voice has no word events', async () => {
    const session = new tts.ScriptSession({ turns, rate: 1 });
    session.play();
    await flush(100);
    session.setRate(0.75);
    expect(session.rate).toBe(0.75);
    await flush(60_000);
    expect(synth.spoken.map((u) => u.rate)).toEqual([1, 0.75, 0.75, 0.75]);
    expect(synth.cancels).toBe(0); // the sentence in progress was not interrupted
    session.setRate(9);
    expect(session.rate).toBe(2);
  });

  it('setRate() switches speed mid-sentence when the voice has word events', async () => {
    synth.boundaries = true;
    const text = 'The quick brown fox jumps over the lazy dog near the river bank today.';
    const session = new tts.ScriptSession({ turns: [{ speaker: 'A', text }] });
    session.play();
    await flush(350);
    session.setRate(1.5);
    await flush(100);
    expect(synth.spoken).toHaveLength(2);
    expect(synth.spoken[1]?.rate).toBe(1.5);
    expect(text.endsWith(synth.spoken[1]?.text ?? 'x')).toBe(true);
    expect((synth.spoken[1]?.text.length ?? 99) < text.length).toBe(true);
    await flush(10_000);
    expect(session.state).toBe('ended');
  });

  it('destroy() cancels speech, drops listeners and makes the session inert', async () => {
    const session = new tts.ScriptSession({ turns });
    const log = watch(session);
    session.play();
    await flush(200);
    session.destroy();
    expect(synth.speaking).toBe(false);
    expect(tts.isSpeaking()).toBe(false);
    const count = synth.spoken.length;
    const events = log.states.length + log.turns.length + log.progress.length;
    session.play();
    session.resume();
    session.seekTo(2);
    session.setRate(1.5);
    session.stop();
    await flush(60_000);
    expect(synth.spoken).toHaveLength(count);
    expect(log.states.length + log.turns.length + log.progress.length).toBe(events);
    expect(session.state).toBe('idle');
    expect(vi.getTimerCount()).toBe(0); // no interval or watchdog left behind
  });

  it('finishes the script even when the engine never fires "end"', async () => {
    synth.behaviour = () => 'no-end';
    const session = new tts.ScriptSession({ turns, narrator: INTRO });
    const log = watch(session);
    session.play();
    await flush(120_000);
    expect(session.state).toBe('ended');
    expect(synth.texts).toEqual([INTRO, ...SPOKEN]);
    expect(log.turns).toEqual([-1, 0, 1, 2, 3]);
    expect(log.ends).toBe(1);
    expect(log.errors).toEqual([]);
  });

  it('pauses with a typed error when the device cannot produce audio', async () => {
    synth.behaviour = () => 'silent';
    const session = new tts.ScriptSession({ turns, voices });
    const log = watch(session);
    session.play();
    await flush(13_000);
    expect(session.state).toBe('paused');
    expect(log.errors.map((e) => e.code)).toEqual(['no-audio']);
    expect(synth.spoken).toHaveLength(2); // the chosen voice, then the default voice
    expect(log.ends).toBe(0);
    await flush(60_000);
    expect(synth.spoken).toHaveLength(2);
  });

  it('reports unsupported browsers through the error event and stays idle', () => {
    uninstallSpeech();
    const session = new tts.ScriptSession({ turns });
    const log = watch(session);
    expect(() => session.play()).not.toThrow();
    expect(session.state).toBe('idle');
    expect(log.errors.map((e) => e.code)).toEqual(['unsupported']);
    expect(() => {
      session.pause();
      session.seekTo(1);
      session.stop();
      session.destroy();
    }).not.toThrow();
  });

  it('gives way to a one-off speak() by pausing, and can resume afterwards', async () => {
    const session = new tts.ScriptSession({ turns });
    const log = watch(session);
    session.play();
    await flush(100);
    const word = tts.speak('sustainable');
    expect(session.state).toBe('paused');
    await flush(2000);
    await expect(word.done).resolves.toBe('ended');
    expect(synth.texts).toEqual([SPOKEN[0], 'sustainable']);
    session.resume();
    await flush(60_000);
    expect(session.state).toBe('ended');
    expect(synth.texts).toEqual([SPOKEN[0], 'sustainable', ...SPOKEN]);
    expect(log.errors).toEqual([]);
  });

  it('a second session takes over from the first', async () => {
    const first = new tts.ScriptSession({ turns });
    const second = new tts.ScriptSession({ turns: [{ speaker: 'A', text: 'Another recording.' }] });
    first.play();
    await flush(100);
    second.play();
    expect(first.state).toBe('paused');
    await flush(5000);
    expect(second.state).toBe('ended');
    expect(first.state).toBe('paused');
  });

  it('pauses quietly when something outside cancels the engine', async () => {
    const session = new tts.ScriptSession({ turns });
    const log = watch(session);
    session.play();
    await flush(100);
    synth.cancel();
    await flush(10);
    expect(session.state).toBe('paused');
    expect(log.errors).toEqual([]);
    await flush(30_000);
    expect(synth.spoken).toHaveLength(1);
  });

  it('skips the between-turn timers in a hidden tab, where timers are throttled', async () => {
    const at: number[] = [];
    const speak = synth.speak.bind(synth);
    synth.speak = (u) => {
      at.push(Date.now());
      speak(u);
    };
    const session = new tts.ScriptSession({ turns, gaps: { sameSpeaker: 5000, speakerChange: 5000 } });
    session.play();
    setHidden(true);
    await flush(60_000);
    expect(session.state).toBe('ended');
    const ended = (i: number) => (at[i] ?? 0) + 10 + (synth.spoken[i]?.text.length ?? 0) * synth.msPerChar;
    expect((at[1] ?? 0) - ended(0)).toBe(0);
    expect(synth.texts).toEqual(SPOKEN);
  });

  it('picks itself up when the tab comes back and the phone had suspended speech', async () => {
    const session = new tts.ScriptSession({ turns });
    session.play();
    await flush(1100); // turn 0 done, gap done, into turn 1
    expect(session.currentTurn).toBe(1);
    setHidden(true);
    synth.loseCurrent();
    await flush(300_000);
    expect(session.state).toBe('playing');
    const before = synth.spoken.length;
    setHidden(false);
    await flush(600);
    expect(synth.spoken).toHaveLength(before + 1);
    expect(synth.texts[before]).toBe(synth.texts[before - 1]); // the interrupted sentence again
    await flush(60_000);
    expect(session.state).toBe('ended');
  });

  it('estimates progress from the clock inside a sentence when there are no word events', async () => {
    const session = new tts.ScriptSession({ turns: [{ speaker: 'A', text: 'A fairly long single sentence that takes a little while to say out loud.' }] });
    const log = watch(session);
    session.play();
    await flush(600);
    expect(session.progress).toBeGreaterThan(0.02);
    expect(session.progress).toBeLessThan(0.96);
    expect(log.progress.length).toBeGreaterThanOrEqual(2);
  });

  it('handles an empty script and blank turns', async () => {
    const empty = new tts.ScriptSession({ turns: [] });
    const log = watch(empty);
    empty.play();
    expect(empty.state).toBe('ended');
    expect(log.ends).toBe(1);
    expect(empty.progress).toBe(1);

    const blanks = new tts.ScriptSession({ turns: [{ speaker: 'A', text: '  ' }, { speaker: 'B', text: 'Hello.' }, { speaker: 'A', text: '[pause]' }], narrator: '   ' });
    expect(blanks.hasNarrator).toBe(false);
    blanks.play();
    await flush(10_000);
    expect(blanks.state).toBe('ended');
    expect(synth.texts).toEqual(['Hello.']);
  });

  it('survives listeners that throw', async () => {
    const session = new tts.ScriptSession({
      turns,
      onTurn: () => {
        throw new Error('boom');
      },
      onProgress: () => {
        throw new Error('boom');
      },
    });
    session.play();
    await flush(60_000);
    expect(session.state).toBe('ended');
    expect(synth.texts).toEqual(SPOKEN);
  });
});

/* ------------------------------------------------------------------ recovery and page lifecycle */

describe('recovery and page lifecycle', () => {
  const turns: ScriptTurn[] = [
    { speaker: 'A', text: 'Good morning, Riverside Sports Centre.' },
    { speaker: 'B', text: 'Hi, I would like to join the gym, please.' },
  ];

  it('skips a voice that already failed this visit instead of waiting it out on every sentence', async () => {
    const voice = fakeVoice('Google UK English Female', 'en-GB', { remote: true });
    synth.behaviour = (u) => (u.voice === voice ? 'silent' : 'normal');
    const handle = tts.speak(LONG, { voice });
    const chunks = chunkText(normaliseForSpeech(LONG));
    // One start timeout for the first sentence, then every sentence plays at once on the default voice.
    await flush(6100 + chunks.length * 3000);
    await expect(handle.done).resolves.toBe('ended');
    expect(synth.spoken.filter((u) => u.voice === voice)).toHaveLength(1);
    expect(synth.texts.slice(1)).toEqual(chunks);
    // The default voice is asked for the same accent as the voice it replaces.
    expect(synth.spoken.slice(1).every((u) => u.voice === null && u.lang === 'en-GB')).toBe(true);
  });

  it('a script speaker whose voice failed keeps their accent on the default voice', async () => {
    const broken = fakeVoice('Microsoft William Online (Natural) - English (Australia)', 'en-AU', { remote: true });
    voicesMod.markVoiceBroken(broken);
    const session = new tts.ScriptSession({ turns: [{ speaker: 'B', text: 'G\'day, how can I help?' }], voices: { B: { voice: broken, pitch: 1, rate: 1, shared: false } } });
    session.play();
    await flush(5000);
    expect(session.state).toBe('ended');
    expect(synth.spoken).toHaveLength(1);
    expect(synth.spoken[0]?.voice).toBeNull();
    expect(synth.spoken[0]?.lang).toBe('en-AU');
  });

  it('calls onStart once even when the engine skips "start" for the first piece', async () => {
    synth.behaviour = (_u, i) => (i === 0 ? 'no-start' : 'normal');
    const onStart = vi.fn();
    const handle = tts.speak(LONG, { onStart });
    await flush(30_000);
    await expect(handle.done).resolves.toBe('ended');
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('leaving the page settles a one-off speak and pauses a playing session (Safari reports a cancel as "end")', async () => {
    synth.cancelReports = 'end'; // so a cancelled sentence looks finished, and naive code would carry on
    const handle = tts.speak(LONG);
    await flush(20);
    window.dispatchEvent(new Event('pagehide'));
    await expect(handle.done).resolves.toBe('cancelled');
    expect(tts.isSpeaking()).toBe(false);
    await flush(5000);
    expect(synth.spoken).toHaveLength(1); // nothing more was said after the page went away

    const session = new tts.ScriptSession({ turns });
    const states: ScriptState[] = [];
    session.on('state', (s) => states.push(s));
    session.play();
    await flush(100);
    const cancelsBefore = synth.cancels;
    window.dispatchEvent(new Event('pagehide'));
    expect(session.state).toBe('paused');
    expect(states).toEqual(['playing', 'paused']);
    expect(synth.cancels).toBeGreaterThan(cancelsBefore);
    session.play(); // back from the back-forward cache: carries on
    await flush(20_000);
    expect(session.state).toBe('ended');
  });

  it('a session whose engine fails at once is paused cleanly with no stale playhead', async () => {
    const Original = window.SpeechSynthesisUtterance;
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      writable: true,
      value: class {
        constructor() {
          throw new Error('blocked');
        }
      },
    });
    const errors: TtsError[] = [];
    const session = new tts.ScriptSession({ turns, onError: (e) => errors.push(e) });
    session.play();
    await flush(200);
    expect(session.state).toBe('paused');
    expect(errors.map((e) => e.code)).toEqual(['failed']);
    expect(session.progress).toBe(0);
    await flush(5000);
    expect(session.progress).toBe(0); // not creeping forward on the clock as if a sentence were playing
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, writable: true, value: Original });
  });
});
