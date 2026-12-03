import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onPhoneLevel, phoneSpeech } from './env';
import { createRecognitionClass } from './native-recognition';
import { createRecognizer } from './recognition';
import { FakePhone, setUserAgent } from './testing';

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/158.0 Mobile Safari/537.36';

describe('the PhoneSpeech stand-in for SpeechRecognition', () => {
  it('passes the language on and reports words still being worked out, then final words', () => {
    const phone = new FakePhone();
    const Recognition = createRecognitionClass(phone);
    const r = new Recognition();
    r.lang = 'en-AU';
    const results: { text: string; final: boolean }[] = [];
    r.onresult = (e) => {
      const item = e.results[0];
      results.push({ text: item?.[0]?.transcript ?? '', final: Boolean(item?.isFinal) });
    };
    r.start();
    expect(phone.starts).toEqual([{ lang: 'en-AU', partial: true }]);
    phone.emit('partial', { text: 'I live in' });
    phone.emit('result', { text: 'I live in Lahore' });
    expect(results).toEqual([
      { text: 'I live in', final: false },
      { text: 'I live in Lahore', final: true },
    ]);
  });

  it('ends once, removes its listeners and ignores events after the end', async () => {
    const phone = new FakePhone();
    const r = new (createRecognitionClass(phone))();
    const onend = vi.fn();
    const onresult = vi.fn();
    r.onend = onend;
    r.onresult = onresult;
    r.start();
    phone.emit('end');
    phone.emit('end');
    await Promise.resolve();
    await Promise.resolve();
    expect(onend).toHaveBeenCalledTimes(1);
    expect(phone.count('result')).toBe(0);
    phone.emit('result', { text: 'late' });
    expect(onresult).not.toHaveBeenCalled();
  });

  it('passes errors on by their Web Speech names', () => {
    const phone = new FakePhone();
    const r = new (createRecognitionClass(phone))();
    const onerror = vi.fn();
    r.onerror = onerror;
    r.start();
    phone.emit('error', { error: 'network' });
    expect(onerror).toHaveBeenCalledWith({ error: 'network' });
  });

  it('reports a refused microphone when the phone will not start', async () => {
    const phone = new FakePhone();
    phone.startError = { code: 'not-allowed' };
    const r = new (createRecognitionClass(phone))();
    const onerror = vi.fn();
    const onend = vi.fn();
    r.onerror = onerror;
    r.onend = onend;
    r.start();
    await vi.waitFor(() => expect(onend).toHaveBeenCalled());
    expect(onerror).toHaveBeenCalledWith({ error: 'not-allowed' });
  });

  it('stop asks the phone for its last words; abort ends at once', () => {
    const phone = new FakePhone();
    const r = new (createRecognitionClass(phone))();
    const onend = vi.fn();
    r.onend = onend;
    r.start();
    r.stop();
    expect(phone.stops).toBe(1);
    expect(onend).not.toHaveBeenCalled();
    r.abort();
    expect(phone.aborts).toBe(1);
    expect(onend).toHaveBeenCalledTimes(1);
  });

  it('refuses a second start while listening, like the browser', () => {
    const r = new (createRecognitionClass(new FakePhone()))();
    r.start();
    expect(() => r.start()).toThrow();
  });

  it('shares the input level with anyone listening, and drops to zero at the end', () => {
    const phone = new FakePhone();
    const r = new (createRecognitionClass(phone))();
    const levels: number[] = [];
    const off = onPhoneLevel((l) => levels.push(l));
    r.start();
    phone.emit('level', { level: 0.6 });
    phone.emit('end');
    off();
    phone.emit('level', { level: 0.9 });
    expect(levels).toEqual([0.6, 0]);
    expect(phoneSpeech.levelListeners.size).toBe(0);
  });
});

describe('the recogniser wrapper running on the phone', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setUserAgent(ANDROID);
  });
  afterEach(() => {
    vi.useRealTimers();
    setUserAgent(null);
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
  });

  it('keeps one transcript across the phone’s one-shot sessions until stopped', async () => {
    const phone = new FakePhone();
    Object.defineProperty(window, 'SpeechRecognition', { value: createRecognitionClass(phone), configurable: true });
    const onEnd = vi.fn();
    const recognizer = createRecognizer({ onEnd });
    expect(recognizer.start()).toBe(true);
    phone.emit('result', { text: 'My hometown is small' });
    phone.emit('end');
    await vi.advanceTimersByTimeAsync(300); // the wrapper opens the next session
    expect(phone.starts).toHaveLength(2);
    phone.emit('result', { text: 'but very friendly' });
    recognizer.stop();
    phone.emit('end');
    await vi.advanceTimersByTimeAsync(10);
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ final: 'My hometown is small but very friendly' }));
  });
});
