import { afterEach, describe, expect, it, vi } from 'vitest';
import * as speech from './index';
import * as tts from './tts';
import * as voices from './voices';
import { installMedia, installRecognition, installSpeech, setUserAgent, uninstallMedia, uninstallRecognition, uninstallSpeech } from './testing';

afterEach(() => {
  vi.useRealTimers();
  uninstallSpeech();
  uninstallMedia();
  uninstallRecognition();
  setUserAgent(null);
});

describe('barrel', () => {
  it('every runtime export is defined', () => {
    for (const [name, value] of Object.entries(speech)) expect(value, name).toBeDefined();
    for (const name of ['speak', 'ScriptSession', 'loadVoices', 'pickVoice', 'assignVoices', 'normaliseForSpeech', 'estimateSeconds',
      'createRecorder', 'createRecognizer', 'analyseSpeech', 'scoreTimings', 'getSpeechSupport', 'isTtsSupported',
      'isRecognitionSupported', 'annotateTranscript', 'estimateScriptSeconds']) {
      expect(name in speech, name).toBe(true);
    }
  });

  it('keeps test doubles and internals out of the public API', () => {
    for (const name of ['FakeSynth', 'installSpeech', 'markVoiceBroken', 'chunkSpans', 'getSynth', 'clamp']) {
      expect(name in speech, name).toBe(false);
    }
  });

  it('tts re-exports the voice and text helpers (the same functions, not copies)', () => {
    expect(tts.loadVoices).toBe(voices.loadVoices);
    expect(tts.pickVoice).toBe(voices.pickVoice);
    expect(tts.assignVoices).toBe(voices.assignVoices);
    expect(tts.normaliseForSpeech).toBe(speech.normaliseForSpeech);
    expect(tts.estimateSeconds).toBe(speech.estimateSeconds);
  });
});

describe('getSpeechSupport', () => {
  it('a browser with nothing: every flag off, with a reason for the recorder', () => {
    const support = speech.getSpeechSupport();
    expect(support).toMatchObject({ tts: false, recorder: false, recognition: false, recogniseWhileRecording: false, embedded: false });
    expect(support.recorderProblem?.code).toBe('unsupported');
  });

  it('a desktop browser with everything', () => {
    installSpeech();
    installMedia();
    installRecognition();
    setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/158.0');
    expect(speech.getSpeechSupport()).toMatchObject({
      tts: true,
      recorder: true,
      recorderProblem: null,
      recognition: true,
      recogniseWhileRecording: true,
    });
  });

  it('a phone: recognition exists but cannot share the microphone with a recording', () => {
    installMedia();
    installRecognition();
    setUserAgent('Mozilla/5.0 (Linux; Android 15) Chrome/158.0 Mobile');
    expect(speech.getSpeechSupport()).toMatchObject({ recorder: true, recognition: true, recogniseWhileRecording: false });
  });
});

describe('estimateScriptSeconds', () => {
  const turns = [
    { speaker: 'A', text: 'Good morning. I would like to book a table for four people on Saturday evening, please.' },
    { speaker: 'B', text: 'Of course. Could I take your name?' },
    { speaker: 'A', text: 'Yes, it is Hartley. H-A-R-T-L-E-Y.' },
  ];

  it('matches what a session would report, gaps and narrator included', () => {
    const narrator = 'You will hear a woman booking a table at a restaurant.';
    const plain = speech.estimateScriptSeconds(turns);
    const withNarrator = speech.estimateScriptSeconds(turns, { narrator });
    expect(plain).toBe(new speech.ScriptSession({ turns }).estimatedSeconds);
    expect(withNarrator).toBe(new speech.ScriptSession({ turns, narrator }).estimatedSeconds);
    expect(withNarrator).toBeGreaterThan(plain);
    expect(plain).toBeGreaterThan(5);
  });

  it('is longer at a slower rate and zero for an empty script', () => {
    expect(speech.estimateScriptSeconds(turns, { rate: 0.7 })).toBeGreaterThan(speech.estimateScriptSeconds(turns, { rate: 1 }));
    expect(speech.estimateScriptSeconds([])).toBe(0);
  });

  it('does not touch the speech engine', () => {
    const synth = installSpeech();
    speech.estimateScriptSeconds(turns, { narrator: 'Hello.' });
    expect(synth.spoken).toHaveLength(0);
    expect(synth.cancels).toBe(0);
  });
});

describe('an unsupported browser', () => {
  it('every entry point settles with a typed "unsupported" result and nothing throws', async () => {
    expect(speech.isTtsSupported()).toBe(false);
    expect(await speech.loadVoices()).toEqual([]);
    expect(speech.getVoicesNow()).toEqual([]);

    const onError = vi.fn();
    const handle = speech.speak('Hello there.', { onError });
    expect(await handle.done).toBe('unsupported');
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: 'unsupported' }));

    const sessionError = vi.fn();
    const session = new speech.ScriptSession({ turns: [{ speaker: 'A', text: 'Hi.' }], onError: sessionError });
    session.play();
    expect(session.state).toBe('idle');
    expect(sessionError).toHaveBeenCalledWith(expect.objectContaining({ code: 'unsupported' }));
    session.destroy();

    const recorder = await speech.createRecorder({ maxSeconds: 60 });
    expect(recorder.ok ? 'ok' : recorder.error.code).toBe('unsupported');

    const recognizer = speech.createRecognizer();
    expect(recognizer.supported).toBe(false);
    expect(recognizer.start()).toBe(false);

    expect(() => speech.stopSpeaking()).not.toThrow();
    expect(() => speech.primeTts()).not.toThrow();
  });
});
