import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canRecogniseWhileRecording, createRecognizer, isRecognitionSupported, type RecognitionResult, type RecognizerOptions } from './recognition';
import { FakeRecognition, installRecognition, setUserAgent, uninstallRecognition } from './testing';

const flush = (ms: number) => vi.advanceTimersByTimeAsync(ms);

const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0 Safari/537.36';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1';

beforeEach(() => {
  vi.useFakeTimers();
  installRecognition();
  setUserAgent(DESKTOP);
});

afterEach(() => {
  vi.useRealTimers();
  uninstallRecognition();
  setUserAgent(null);
  delete (navigator as unknown as { maxTouchPoints?: number }).maxTouchPoints;
});

function current(): FakeRecognition {
  const instance = FakeRecognition.last;
  if (!instance) throw new Error('no recogniser was created');
  return instance;
}

function setup(options: RecognizerOptions = {}) {
  const onResult = vi.fn<(result: RecognitionResult) => void>();
  const onError = vi.fn();
  const onEnd = vi.fn<(result: RecognitionResult) => void>();
  const recognizer = createRecognizer({ onResult, onError, onEnd, ...options });
  return { recognizer, onResult, onError, onEnd };
}

describe('support', () => {
  it('detects the prefixed and unprefixed constructors', () => {
    expect(isRecognitionSupported()).toBe(true);
    uninstallRecognition();
    expect(isRecognitionSupported()).toBe(false);
    installRecognition('SpeechRecognition');
    expect(isRecognitionSupported()).toBe(true);
  });

  it('is an inert object on unsupported browsers: start() returns false and reports why', () => {
    uninstallRecognition();
    const { recognizer, onError, onEnd } = setup();
    expect(recognizer.supported).toBe(false);
    expect(recognizer.start()).toBe(false);
    expect(recognizer.listening).toBe(false);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: 'unsupported' }));
    expect(onError.mock.calls[0]?.[0].message).toMatch(/recording works without one/);
    recognizer.stop();
    recognizer.abort();
    expect(onEnd).not.toHaveBeenCalled();
    expect(recognizer.transcript).toBe('');
  });

  it('only runs alongside a recording on desktop', () => {
    expect(canRecogniseWhileRecording()).toBe(true);
    setUserAgent(ANDROID);
    expect(canRecogniseWhileRecording()).toBe(false);
    setUserAgent(IPHONE);
    expect(canRecogniseWhileRecording()).toBe(false);
    // iPadOS says it is a Mac; touch support gives it away.
    setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15');
    expect(canRecogniseWhileRecording()).toBe(true);
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 5 });
    expect(canRecogniseWhileRecording()).toBe(false);
    uninstallRecognition();
    setUserAgent(DESKTOP);
    expect(canRecogniseWhileRecording()).toBe(false);
  });
});

describe('createRecognizer', () => {
  it('configures the engine: British English, continuous, interim results', () => {
    const { recognizer } = setup();
    expect(recognizer.start()).toBe(true);
    const engine = current();
    expect(engine.started).toBe(true);
    expect(engine.lang).toBe('en-GB');
    expect(engine.continuous).toBe(true);
    expect(engine.interimResults).toBe(true);
    expect(engine.maxAlternatives).toBe(1);
    expect(recognizer.listening).toBe(true);
  });

  it('honours lang and interim options', () => {
    const { recognizer } = setup({ lang: 'en-AU', interim: false });
    recognizer.start();
    expect(current().lang).toBe('en-AU');
    expect(current().interimResults).toBe(false);
  });

  it('reports final and interim text as it arrives', () => {
    const { recognizer, onResult } = setup();
    recognizer.start();
    current().results([['  my home  town ', true], ['is quite', false]]);
    expect(onResult).toHaveBeenLastCalledWith({ final: 'my home town', interim: 'is quite', segments: ['my home town'] });
    current().results([['my home town', true], ['is quite small', true]]);
    expect(onResult).toHaveBeenLastCalledWith({
      final: 'my home town is quite small',
      interim: '',
      segments: ['my home town', 'is quite small'],
    });
    expect(recognizer.transcript).toBe('my home town is quite small');
  });

  it('start() twice does not open a second engine', () => {
    const { recognizer } = setup();
    recognizer.start();
    expect(recognizer.start()).toBe(true);
    expect(FakeRecognition.instances).toHaveLength(1);
  });

  it('restarts itself on the silence time-out and keeps one continuous transcript', async () => {
    const { recognizer, onEnd, onError } = setup();
    recognizer.start();
    const first = current();
    first.results([['I live in a small village', true]]);
    await flush(8000);
    first.fail('no-speech'); // silence: not an error worth showing
    first.end();
    expect(recognizer.listening).toBe(true);
    await flush(300);
    const second = current();
    expect(second).not.toBe(first);
    expect(second.started).toBe(true);
    second.results([['near the coast', true]]);
    expect(recognizer.transcript).toBe('I live in a small village near the coast');
    expect(onError).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('ignores late events from an engine it has already replaced', async () => {
    const { recognizer, onResult } = setup();
    recognizer.start();
    const first = current();
    await flush(5000);
    first.end();
    await flush(300);
    const calls = onResult.mock.calls.length;
    first.results([['ghost words', true]]);
    expect(onResult.mock.calls.length).toBe(calls);
    expect(recognizer.transcript).toBe('');
  });

  it('keeps listening through long thinking pauses', async () => {
    const { recognizer, onError, onEnd } = setup();
    recognizer.start();
    for (let i = 0; i < 20; i += 1) {
      await flush(8000); // Chrome gives up on silence after several seconds
      current().end();
      await flush(300);
    }
    expect(recognizer.listening).toBe(true);
    expect(onError).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
    current().results([['finally an answer', true]]);
    expect(recognizer.transcript).toBe('finally an answer');
  });

  it('ends quietly after minutes of silence in case the caller forgot to stop it', async () => {
    const { recognizer, onError, onEnd } = setup();
    recognizer.start();
    for (let i = 0; i < 45 && recognizer.listening; i += 1) {
      await flush(8000);
      current().end();
      await flush(300);
    }
    expect(recognizer.listening).toBe(false);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();
  });

  it('gives up with a friendly error when the service keeps failing instantly', async () => {
    const { recognizer, onError, onEnd } = setup();
    recognizer.start();
    for (let i = 0; i < 10 && recognizer.listening; i += 1) {
      const before = FakeRecognition.instances.length;
      current().end(); // ends at once, having heard nothing
      // Wait for the restart, then fail again straight away.
      for (let t = 0; t < 200 && recognizer.listening && FakeRecognition.instances.length === before; t += 1) await flush(100);
    }
    expect(recognizer.listening).toBe(false);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: 'unavailable' }));
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(FakeRecognition.instances.length).toBe(6);
  });

  it('backs off between quick failures', async () => {
    const { recognizer } = setup();
    recognizer.start();
    current().end();
    await flush(300);
    expect(FakeRecognition.instances).toHaveLength(1); // waits 0.5 s, not the usual 0.25 s
    await flush(300);
    expect(FakeRecognition.instances).toHaveLength(2);
  });

  it('stop() lets the engine deliver its last words, then ends once', async () => {
    const { recognizer, onEnd } = setup();
    recognizer.start();
    const engine = current();
    engine.results([['it was', true], ['a lovely', false]]);
    recognizer.stop();
    expect(engine.stopped).toBe(true);
    expect(recognizer.listening).toBe(true); // still waiting for the final result
    engine.results([['it was', true], ['a lovely day', true]]);
    engine.end();
    expect(recognizer.listening).toBe(false);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith({ final: 'it was a lovely day', interim: '', segments: ['it was', 'a lovely day'] });
    await flush(5000);
    expect(FakeRecognition.instances).toHaveLength(1); // no restart after stop()
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('stop() still ends when the engine never fires onend', async () => {
    const { recognizer, onEnd } = setup();
    recognizer.start();
    const engine = current();
    engine.results([['hello there', true]]);
    recognizer.stop();
    await flush(1000);
    expect(onEnd).not.toHaveBeenCalled();
    await flush(600);
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ final: 'hello there' }));
    expect(engine.aborted).toBe(true);
    expect(recognizer.listening).toBe(false);
  });

  it('stop() between two sessions ends at once', async () => {
    const { recognizer, onEnd } = setup();
    recognizer.start();
    current().results([['one', true]]);
    await flush(5000);
    current().end();
    recognizer.stop(); // during the restart delay
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ final: 'one' }));
    await flush(1000);
    expect(FakeRecognition.instances).toHaveLength(1);
  });

  it.each([
    ['not-allowed', 'permission-denied'],
    ['service-not-allowed', 'permission-denied'],
    ['audio-capture', 'no-microphone'],
    ['network', 'network'],
    ['language-not-supported', 'language-not-supported'],
  ])('a fatal "%s" error reports %s and stops for good', async (native, code) => {
    const { recognizer, onError, onEnd } = setup();
    recognizer.start();
    current().fail(native);
    current().end();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code }));
    expect(onEnd).toHaveBeenCalledTimes(1);
    await flush(5000);
    expect(FakeRecognition.instances).toHaveLength(1);
  });

  it('a fatal error still ends when the engine never fires onend', async () => {
    const { recognizer, onEnd } = setup();
    recognizer.start();
    current().fail('network');
    await flush(1600);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(recognizer.listening).toBe(false);
  });

  it('tells the learner the transcript needs a connection, and that the recording does not', () => {
    const { recognizer, onError } = setup();
    recognizer.start();
    current().fail('network');
    expect(onError.mock.calls[0]?.[0].message).toMatch(/internet connection.*recording still works/);
  });

  it('a non-fatal glitch is not shown, and listening carries on', async () => {
    const { recognizer, onError } = setup();
    recognizer.start();
    current().fail('bad-grammar');
    await flush(5000);
    current().end();
    await flush(300);
    expect(onError).not.toHaveBeenCalled();
    expect(recognizer.listening).toBe(true);
    expect(FakeRecognition.instances).toHaveLength(2);
  });

  it('Android: one-shot sessions chained together, and repeated growing phrases kept once', async () => {
    setUserAgent(ANDROID);
    const { recognizer } = setup();
    recognizer.start();
    expect(current().continuous).toBe(false);
    current().results([
      ['my favourite', true],
      ['my favourite place', true],
      ['My favourite place is the park', true],
    ]);
    expect(recognizer.transcript).toBe('My favourite place is the park');
    await flush(3000);
    current().end();
    await flush(300);
    current().results([['because it is quiet', true]]);
    expect(recognizer.transcript).toBe('My favourite place is the park because it is quiet');
  });

  it('abort() stops at once and drops words still being recognised', () => {
    const { recognizer, onEnd } = setup();
    recognizer.start();
    const engine = current();
    engine.results([['keep this', true]]);
    // A restart commits the first session; the second is still open when we abort.
    engine.end();
    vi.advanceTimersByTime(300);
    current().results([['drop this', true]]);
    recognizer.abort();
    expect(current().aborted).toBe(true);
    expect(recognizer.listening).toBe(false);
    expect(onEnd).toHaveBeenCalledWith(expect.objectContaining({ final: 'keep this' }));
  });

  it('reset() clears the transcript for a new answer', () => {
    const { recognizer } = setup();
    recognizer.start();
    current().results([['first answer', true]]);
    recognizer.reset();
    expect(recognizer.transcript).toBe('');
  });

  it('reset() during a live session stays reset when the engine re-sends its whole result list', () => {
    const { recognizer, onResult } = setup();
    recognizer.start();
    current().results([['first answer', true], ['and a bit', false]]);
    recognizer.reset();
    // Chrome sends the session's full list with every result, old answer included.
    current().results([['first answer', true], ['and a bit more', true], ['second', false]]);
    expect(recognizer.transcript).toBe('');
    expect(onResult).toHaveBeenLastCalledWith(expect.objectContaining({ final: '', interim: 'second' }));
    current().results([['first answer', true], ['and a bit more', true], ['second answer', true]]);
    expect(recognizer.transcript).toBe('second answer');
    // A fresh native session after a silence time-out starts its own list from zero.
    current().end();
    vi.advanceTimersByTime(300);
    current().results([['third', true]]);
    expect(recognizer.transcript).toBe('second answer third');
  });

  it('reports unavailable when the engine refuses to start', () => {
    FakeRecognition.failStart = true;
    const { recognizer, onError, onEnd } = setup();
    expect(recognizer.start()).toBe(false);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: 'unavailable' }));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('can be started again after it has ended', () => {
    const { recognizer } = setup();
    recognizer.start();
    recognizer.abort();
    expect(recognizer.start()).toBe(true);
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(current().started).toBe(true);
  });

  it('survives callbacks that throw', async () => {
    const boom = () => {
      throw new Error('boom');
    };
    const recognizer = createRecognizer({ onResult: boom, onError: boom, onEnd: boom });
    recognizer.start();
    current().results([['still here', true]]);
    current().fail('network');
    await flush(2000);
    expect(recognizer.listening).toBe(false);
    expect(recognizer.transcript).toBe('still here');
  });
});
