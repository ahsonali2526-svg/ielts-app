import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createRecorder,
  isRecorderSupported,
  pickMimeType,
  queryMicPermission,
  recorderProblem,
  releaseRecording,
  type Recorder,
  type RecorderOptions,
  type Recording,
} from './recorder';
import { FakeAudioContext, FakeMediaRecorder, installMedia, mediaError, uninstallMedia, type FakeMedia } from './testing';

let media: FakeMedia;
const flush = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  media = installMedia();
});

afterEach(() => {
  vi.useRealTimers();
  uninstallMedia();
  delete (navigator as unknown as { permissions?: unknown }).permissions;
});

async function ready(options: Partial<RecorderOptions> = {}): Promise<Recorder> {
  const result = await createRecorder({ maxSeconds: 120, ...options });
  if (!result.ok) throw new Error(`expected a recorder, got ${result.error.code}`);
  return result.recorder;
}

/** Stop, let the fake engine hand over its data, and return the take. */
async function stopAndWait(recorder: Recorder): Promise<Recording> {
  const pending = recorder.stop();
  await flush(20);
  return pending;
}

const lastRecorder = () => {
  const instance = FakeMediaRecorder.instances[FakeMediaRecorder.instances.length - 1];
  if (!instance) throw new Error('no MediaRecorder was created');
  return instance;
};

describe('support checks', () => {
  it('reports a working setup as supported', () => {
    expect(recorderProblem()).toBeNull();
    expect(isRecorderSupported()).toBe(true);
  });

  it('resolves with a typed "unsupported" result, never throwing, when the APIs are missing', async () => {
    uninstallMedia();
    expect(isRecorderSupported()).toBe(false);
    const result = await createRecorder({ maxSeconds: 30 });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('unsupported');
      expect(result.error.message).toMatch(/cannot record/);
      expect(result.error.embedded).toBe(false);
    }
  });

  it('needs MediaRecorder as well as getUserMedia (old Safari has only one)', async () => {
    delete (window as unknown as { MediaRecorder?: unknown }).MediaRecorder;
    const result = await createRecorder({ maxSeconds: 30 });
    expect(result.ok ? 'ok' : result.error.code).toBe('unsupported');
    expect(media.requests).toHaveLength(0); // never asked for the microphone it could not use
  });

  it('explains an insecure (http) page before asking for permission', async () => {
    Object.defineProperty(window, 'isSecureContext', { configurable: true, writable: true, value: false });
    const result = await createRecorder({ maxSeconds: 30 });
    expect(result.ok ? 'ok' : result.error.code).toBe('insecure-context');
    expect(media.requests).toHaveLength(0);
  });

  it('explains an iframe whose host has not allowed the microphone', async () => {
    Object.defineProperty(document, 'featurePolicy', {
      configurable: true,
      value: { allowsFeature: (feature: string) => feature !== 'microphone' },
    });
    const result = await createRecorder({ maxSeconds: 30 });
    expect(result.ok ? 'ok' : result.error.code).toBe('blocked-by-policy');
    if (!result.ok) expect(result.error.message).toMatch(/own tab/);
  });
});

describe('createRecorder errors', () => {
  it.each([
    ['NotAllowedError', 'permission-denied'],
    ['PermissionDeniedError', 'permission-denied'],
    ['SecurityError', 'permission-denied'],
    ['NotReadableError', 'microphone-busy'],
    ['AbortError', 'microphone-busy'],
    ['TypeError', 'unsupported'],
    ['WeirdError', 'unknown'],
  ])('maps %s to %s', async (name, code) => {
    media.failures.push(mediaError(name));
    const result = await createRecorder({ maxSeconds: 30 });
    expect(result.ok ? 'ok' : result.error.code).toBe(code);
  });

  it('retries with a plain request when the processing hints are rejected', async () => {
    media.failures.push(mediaError('OverconstrainedError'));
    const result = await createRecorder({ maxSeconds: 30 });
    expect(result.ok).toBe(true);
    expect(media.requests).toHaveLength(2);
    expect(media.requests[1]).toEqual({ audio: true });
  });

  it('reports no microphone when the plain request fails too', async () => {
    media.failures.push(mediaError('NotFoundError'), mediaError('NotFoundError'));
    const result = await createRecorder({ maxSeconds: 30 });
    expect(result.ok ? 'ok' : result.error.code).toBe('no-microphone');
    if (!result.ok) expect(result.error.message).toMatch(/No microphone/);
  });

  it('does not reject when getUserMedia throws synchronously', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: () => {
          throw mediaError('NotAllowedError');
        },
      },
    });
    await expect(createRecorder({ maxSeconds: 30 })).resolves.toMatchObject({ ok: false, error: { code: 'permission-denied' } });
  });

  it('every error message is friendly and free of em dashes', async () => {
    for (const name of ['NotAllowedError', 'NotFoundError', 'NotReadableError', 'Nope']) {
      media.failures.push(mediaError(name), mediaError(name));
      const result = await createRecorder({ maxSeconds: 30 });
      if (result.ok) throw new Error('expected an error');
      expect(result.error.message).not.toMatch(/—|\bjust\b|\bsimply\b/);
      expect(result.error.message.endsWith('.')).toBe(true);
    }
  });
});

describe('pickMimeType', () => {
  it('Chrome: WebM with Opus', () => {
    expect(pickMimeType()).toBe('audio/webm;codecs=opus');
  });

  it('Safari: MP4', () => {
    FakeMediaRecorder.supported = new Set(['audio/mp4']);
    expect(pickMimeType()).toBe('audio/mp4');
  });

  it('Firefox: Ogg with Opus', () => {
    FakeMediaRecorder.supported = new Set(['audio/ogg;codecs=opus', 'audio/ogg']);
    expect(pickMimeType()).toBe('audio/ogg;codecs=opus');
  });

  it('lets the browser choose when nothing on the list is supported', async () => {
    FakeMediaRecorder.supported = new Set();
    expect(pickMimeType()).toBe('');
    const recorder = await ready();
    expect(lastRecorder().options).toEqual({ audioBitsPerSecond: 64_000 });
    recorder.start();
    const take = await stopAndWait(recorder);
    expect(take.mimeType).toBe('audio/webm'); // labelled with what the browser actually used
  });

  it('is empty when MediaRecorder is missing', () => {
    delete (window as unknown as { MediaRecorder?: unknown }).MediaRecorder;
    expect(pickMimeType()).toBe('');
  });
});

describe('recording', () => {
  it('records a take with blob, url, seconds and mime type, then releases the microphone', async () => {
    const onStop = vi.fn();
    const recorder = await ready({ onStop });
    const engine = lastRecorder();
    expect(recorder.state).toBe('ready');
    expect(engine.options).toEqual({ mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 64_000 });

    recorder.start();
    expect(recorder.state).toBe('recording');
    expect(engine.timeslice).toBe(1000);
    await flush(3000);
    expect(recorder.seconds).toBe(3);

    const take = await stopAndWait(recorder);
    expect(take.url).toBe('blob:take-1');
    expect(take.blob.size).toBeGreaterThan(0);
    expect(take.blob.type).toBe('audio/webm;codecs=opus');
    expect(take.seconds).toBe(3);
    expect(take.mimeType).toBe('audio/webm;codecs=opus');
    expect(recorder.state).toBe('stopped');
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(onStop).toHaveBeenCalledWith(take);

    expect(media.streams[0]?.tracks.every((t) => t.stopped)).toBe(true);
    expect(FakeAudioContext.instances[0]?.state).toBe('closed');
  });

  it('stop() is safe to call twice and returns the same take', async () => {
    const recorder = await ready();
    recorder.start();
    await flush(1000);
    const first = recorder.stop();
    const second = recorder.stop();
    await flush(20);
    expect(await first).toBe(await second);
  });

  it('starts the level meter at once, so the learner can check the microphone before recording', async () => {
    const onLevel = vi.fn();
    FakeAudioContext.level = 0.2;
    const recorder = await ready({ onLevel });
    await flush(200);
    expect(onLevel).toHaveBeenCalled();
    expect(recorder.getLevel()).toBeCloseTo(0.65, 1); // speech at RMS 0.2 fills about two thirds of the meter
    recorder.start();
    expect(FakeAudioContext.instances[0]?.resumed).toBeGreaterThan(0); // resumed inside the user gesture
    recorder.cancel();
    expect(onLevel).toHaveBeenLastCalledWith(0); // the meter drops to zero when the microphone closes
    expect(recorder.getLevel()).toBe(0);
  });

  it('ticks the clock about five times a second while recording', async () => {
    const onTick = vi.fn();
    const recorder = await ready({ onTick });
    await flush(1000);
    expect(onTick).not.toHaveBeenCalled(); // not before start()
    recorder.start();
    expect(onTick).toHaveBeenLastCalledWith(0);
    await flush(1000);
    const values = onTick.mock.calls.map((call) => call[0] as number);
    expect(values.length).toBeGreaterThanOrEqual(5);
    expect(values).toEqual([...values].sort((a, b) => a - b));
    expect(values[values.length - 1]).toBeCloseTo(1, 1);
    recorder.cancel();
  });

  it('stops by itself at the time limit and hands over the take', async () => {
    const onStop = vi.fn();
    const recorder = await ready({ maxSeconds: 2, onStop });
    recorder.start();
    await flush(2200);
    expect(onStop).toHaveBeenCalledTimes(1);
    const take = onStop.mock.calls[0]?.[0] as Recording;
    expect(take.seconds).toBe(2);
    expect(recorder.state).toBe('stopped');
    expect(media.streams[0]?.tracks[0]?.stopped).toBe(true);
  });

  it('uses a sensible limit when maxSeconds is nonsense', async () => {
    const recorder = await ready({ maxSeconds: Number.NaN });
    recorder.start();
    await flush(60_000);
    expect(recorder.state).toBe('recording');
    recorder.cancel();
  });

  it('cancel() discards the take, releases everything and never calls onStop', async () => {
    const onStop = vi.fn();
    const recorder = await ready({ onStop });
    recorder.start();
    await flush(1500);
    recorder.cancel();
    expect(recorder.state).toBe('cancelled');
    expect(media.streams[0]?.tracks[0]?.stopped).toBe(true);
    expect(FakeAudioContext.instances[0]?.state).toBe('closed');
    const take = await stopAndWait(recorder);
    expect(take.blob.size).toBe(0);
    expect(take.url).toBe('');
    expect(onStop).not.toHaveBeenCalled();
  });

  it('stopping a recorder that never started gives an empty take and releases the microphone', async () => {
    const onStop = vi.fn();
    const recorder = await ready({ onStop });
    const take = await stopAndWait(recorder);
    expect(take.seconds).toBe(0);
    expect(take.url).toBe('');
    expect(onStop).not.toHaveBeenCalled();
    expect(media.streams[0]?.tracks[0]?.stopped).toBe(true);
  });

  it('still finishes when the engine forgets to fire onstop', async () => {
    FakeMediaRecorder.forgetOnStop = true;
    const recorder = await ready();
    recorder.start();
    await flush(4000);
    const pending = recorder.stop();
    let settled = false;
    void pending.then(() => (settled = true));
    await flush(500);
    expect(settled).toBe(false);
    await flush(2000);
    const take = await pending;
    expect(take.blob.size).toBeGreaterThan(0); // the data that did arrive is kept
    expect(take.seconds).toBe(4); // the clock stopped when stop was asked for, not when the guard fired
  });

  it('keeps what was captured when the microphone is unplugged mid-take', async () => {
    const onStop = vi.fn();
    const recorder = await ready({ onStop });
    recorder.start();
    await flush(2000);
    media.streams[0]?.tracks[0]?.unplug();
    await flush(20);
    expect(onStop).toHaveBeenCalledTimes(1);
    expect((onStop.mock.calls[0]?.[0] as Recording).seconds).toBe(2);
  });

  it('an unplugged microphone before start() cancels quietly', async () => {
    const recorder = await ready();
    media.streams[0]?.tracks[0]?.unplug();
    expect(recorder.state).toBe('cancelled');
  });

  it('falls back to start() without a timeslice on engines that reject one', async () => {
    FakeMediaRecorder.rejectTimeslice = true;
    const recorder = await ready();
    recorder.start();
    expect(recorder.state).toBe('recording');
    expect(lastRecorder().timeslice).toBeUndefined();
    recorder.cancel();
  });

  it('records without Web Audio: no meter, no activity stats, no crash', async () => {
    uninstallMedia();
    media = installMedia({ audioContext: false });
    const recorder = await ready();
    recorder.start();
    await flush(1000);
    expect(recorder.getLevel()).toBe(0);
    const take = await stopAndWait(recorder);
    expect(take.blob.size).toBeGreaterThan(0);
    expect(take.activity).toBeNull();
  });

  it('measures pauses from the input level alone', async () => {
    const recorder = await ready();
    recorder.start();
    FakeAudioContext.level = 0.2;
    await flush(1000);
    FakeAudioContext.level = 0;
    await flush(600); // a pause long enough to count
    FakeAudioContext.level = 0.2;
    await flush(1000);
    FakeAudioContext.level = 0;
    await flush(500); // trailing silence is trimmed
    const take = await stopAndWait(recorder);
    expect(take.activity).not.toBeNull();
    expect(take.activity?.pauses).toBe(1);
    expect(take.activity?.longPauses).toBe(0);
    expect(take.activity?.totalSeconds).toBeCloseTo(2.6, 1);
    expect(take.activity?.verdict).toBe('flowing');
  });

  it('a throwing callback cannot leave the microphone open', async () => {
    const recorder = await ready({
      onLevel: () => {
        throw new Error('boom');
      },
      onTick: () => {
        throw new Error('boom');
      },
    });
    recorder.start();
    await flush(500);
    const take = await stopAndWait(recorder);
    expect(take.seconds).toBe(0.5);
    expect(media.streams[0]?.tracks[0]?.stopped).toBe(true);
  });

  it('a recorder is single-use: start() after stop does nothing', async () => {
    const recorder = await ready();
    recorder.start();
    await flush(500);
    await stopAndWait(recorder);
    recorder.start();
    expect(recorder.state).toBe('stopped');
    expect(FakeMediaRecorder.instances).toHaveLength(1);
  });
});

describe('helpers', () => {
  it('releaseRecording revokes the object URL and ignores empty takes', () => {
    releaseRecording({ url: 'blob:take-9' });
    releaseRecording({ url: '' });
    releaseRecording(null);
    releaseRecording(undefined);
    expect(media.revoked).toEqual(['blob:take-9']);
  });

  it('queryMicPermission reads the permission state where the browser shares it', async () => {
    expect(await queryMicPermission()).toBe('unknown');
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: () => Promise.resolve({ state: 'denied' }) },
    });
    expect(await queryMicPermission()).toBe('denied');
    Object.defineProperty(navigator, 'permissions', {
      configurable: true,
      value: { query: () => Promise.reject(new TypeError('microphone is not a valid name')) },
    });
    expect(await queryMicPermission()).toBe('unknown'); // Firefox and Safari
  });
});

describe('lifecycle safety', () => {
  it('an already aborted signal gives "cancelled" without asking for the microphone', async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await createRecorder({ maxSeconds: 30, signal: controller.signal });
    expect(result.ok ? 'ok' : result.error.code).toBe('cancelled');
    expect(media.requests).toHaveLength(0);
  });

  it('a screen closed while the permission prompt is open hands the microphone straight back', async () => {
    const controller = new AbortController();
    const pending = createRecorder({ maxSeconds: 30, signal: controller.signal });
    controller.abort(); // the effect cleanup runs before the learner answers the prompt
    const result = await pending;
    expect(result.ok ? 'ok' : result.error.code).toBe('cancelled');
    if (!result.ok) expect(result.error.message.endsWith('.')).toBe(true);
    expect(media.streams[0]?.tracks[0]?.stopped).toBe(true);
    expect(FakeMediaRecorder.instances).toHaveLength(0);
  });

  it('aborting later acts like cancel(): no take, no onStop, everything released', async () => {
    const controller = new AbortController();
    const onStop = vi.fn();
    const recorder = await ready({ signal: controller.signal, onStop });
    expect(recorder.start()).toBe(true);
    await flush(500);
    controller.abort();
    expect(recorder.state).toBe('cancelled');
    await flush(100);
    expect(onStop).not.toHaveBeenCalled();
    expect(media.streams[0]?.tracks[0]?.stopped).toBe(true);
    expect(FakeAudioContext.instances[0]?.state).toBe('closed');
  });

  it('start() says whether recording began', async () => {
    const recorder = await ready();
    expect(recorder.start()).toBe(true);
    expect(recorder.start()).toBe(false); // already recording
    await stopAndWait(recorder);
    expect(recorder.start()).toBe(false); // single use

    const broken = await ready();
    const instance = FakeMediaRecorder.instances[1];
    if (instance) instance.state = 'recording'; // the engine refuses to start
    expect(broken.start()).toBe(false);
    expect(broken.state).toBe('stopped');
  });

  it('resumes the meter when the microphone opens, so the level check works before start()', async () => {
    await ready();
    expect(FakeAudioContext.instances[0]?.resumed).toBeGreaterThan(0);
    expect(FakeAudioContext.instances[0]?.state).toBe('running');
  });

  it('in a background tab the limit still lands on time and no made-up pause stats are given', async () => {
    // Background tabs throttle intervals to about once a second: emulate that for the recorder's sampler.
    const original = globalThis.setInterval;
    const spy = vi
      .spyOn(globalThis, 'setInterval')
      .mockImplementation(((fn: () => void) => original(fn, 1000)) as unknown as typeof setInterval);
    try {
      const onStop = vi.fn();
      const onTick = vi.fn();
      FakeAudioContext.level = 0.2;
      const recorder = await ready({ maxSeconds: 2.5, onStop, onTick });
      recorder.start();
      await flush(2520);
      expect(recorder.state).toBe('stopped'); // not waiting for the next throttled tick at 3 s
      expect(onStop).toHaveBeenCalledTimes(1);
      const take = onStop.mock.calls[0]?.[0] as Recording;
      expect(take.seconds).toBe(2.5);
      expect(onTick).toHaveBeenLastCalledWith(2.5);
      expect(take.activity).toBeNull(); // two or three samples cannot describe pauses
    } finally {
      spy.mockRestore();
    }
  });
});
