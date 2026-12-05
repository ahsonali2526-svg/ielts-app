import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { phoneSpeech } from './env';
import { createRecognitionClass } from './native-recognition';
import { FakePhone, setUserAgent } from './testing';
import { canWriteDown, captureMode, createTranscriber, prefersTranscript, setCaptureMode, type Transcription } from './transcriber';

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/158.0 Mobile Safari/537.36';

let phone: FakePhone;

beforeEach(() => {
  vi.useFakeTimers();
  setUserAgent(ANDROID);
  phone = new FakePhone();
  Object.defineProperty(window, 'SpeechRecognition', { value: createRecognitionClass(phone), configurable: true });
  phoneSpeech.available = true;
  phoneSpeech.requestMic = () => phone.requestPermissions().then((s) => s.microphone === 'granted');
});

afterEach(() => {
  vi.useRealTimers();
  setUserAgent(null);
  delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  phoneSpeech.available = false;
  phoneSpeech.requestMic = null;
});

describe('prefersTranscript', () => {
  it('records audio by default, even where the phone could write the answer down', () => {
    expect(canWriteDown()).toBe(true);
    expect(captureMode()).toBe('audio');
    expect(prefersTranscript()).toBe(false);
  });

  it('writes the answer down only once the learner chose words, and only inside the app', () => {
    setCaptureMode('words');
    expect(captureMode()).toBe('words');
    expect(window.localStorage.getItem('c9.speaking.capture')).toBe('words');
    expect(prefersTranscript()).toBe(true);
    phoneSpeech.available = false;
    expect(canWriteDown()).toBe(false);
    expect(prefersTranscript()).toBe(false);
    setCaptureMode('audio');
    phoneSpeech.available = true;
    expect(prefersTranscript()).toBe(false);
  });

  it('treats anything unexpected in storage as audio', () => {
    window.localStorage.setItem('c9.speaking.capture', 'video');
    expect(captureMode()).toBe('audio');
  });
});

describe('createTranscriber', () => {
  it('refuses when the microphone is not allowed', async () => {
    phone.mic = 'denied';
    const result = await createTranscriber({ maxSeconds: 30 });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('permission-denied');
      expect(result.error.message).toMatch(/phone settings/);
    }
  });

  it('refuses outside the app, so screens record audio instead', async () => {
    phoneSpeech.available = false;
    const result = await createTranscriber({ maxSeconds: 30 });
    expect(result.ok).toBe(false);
  });

  it('writes the answer down, times it and hands back a take with no audio', async () => {
    const onText = vi.fn();
    const onStop = vi.fn<(take: Transcription) => void>();
    const result = await createTranscriber({ maxSeconds: 60, onText, onStop });
    if (!result.ok) throw new Error('expected a transcriber');
    const t = result.recorder;
    expect(t.start()).toBe(true);
    expect(t.state).toBe('recording');
    phone.emit('partial', { text: 'I usually' });
    expect(onText).toHaveBeenLastCalledWith('', 'I usually');
    phone.emit('result', { text: 'I usually walk to work' });
    expect(onText).toHaveBeenLastCalledWith('I usually walk to work', '');
    await vi.advanceTimersByTimeAsync(12_000);
    const stopping = t.stop();
    phone.emit('end');
    const take = await stopping;
    expect(take.transcript).toBe('I usually walk to work');
    expect(take.url).toBe('');
    expect(take.blob.size).toBe(0);
    expect(take.seconds).toBeCloseTo(12, 0);
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(await t.stop()).toBe(take); // later calls return the same take
  });

  it('stops by itself at the time limit', async () => {
    const onStop = vi.fn();
    const result = await createTranscriber({ maxSeconds: 5, onStop });
    if (!result.ok) throw new Error('expected a transcriber');
    result.recorder.start();
    phone.emit('result', { text: 'Short answer' });
    await vi.advanceTimersByTimeAsync(5_000);
    phone.emit('end');
    await vi.advanceTimersByTimeAsync(10);
    expect(onStop).toHaveBeenCalledWith(expect.objectContaining({ transcript: 'Short answer', seconds: 5 }));
  });

  it('never waits for ever if the phone does not finish', async () => {
    const result = await createTranscriber({ maxSeconds: 60 });
    if (!result.ok) throw new Error('expected a transcriber');
    result.recorder.start();
    phone.emit('result', { text: 'Half an answer' });
    const stopping = result.recorder.stop();
    await vi.advanceTimersByTimeAsync(3_000);
    expect((await stopping).transcript).toBe('Half an answer');
  });

  it('cancel throws the answer away and releases the microphone', async () => {
    const onStop = vi.fn();
    const result = await createTranscriber({ maxSeconds: 60, onStop });
    if (!result.ok) throw new Error('expected a transcriber');
    result.recorder.start();
    result.recorder.cancel();
    expect(result.recorder.state).toBe('cancelled');
    expect(phone.aborts).toBe(1);
    expect(onStop).not.toHaveBeenCalled();
  });

  it('follows the phone’s input level for the meter', async () => {
    const onLevel = vi.fn();
    const result = await createTranscriber({ maxSeconds: 60, onLevel });
    if (!result.ok) throw new Error('expected a transcriber');
    result.recorder.start();
    phone.emit('level', { level: 0.4 });
    expect(onLevel).toHaveBeenLastCalledWith(0.4);
    expect(result.recorder.getLevel()).toBe(0.4);
  });

  it('an aborted signal cancels it', async () => {
    const controller = new AbortController();
    const result = await createTranscriber({ maxSeconds: 60, signal: controller.signal });
    if (!result.ok) throw new Error('expected a transcriber');
    result.recorder.start();
    controller.abort();
    expect(result.recorder.state).toBe('cancelled');
  });
});
