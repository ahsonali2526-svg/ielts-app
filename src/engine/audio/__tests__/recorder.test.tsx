/**
 * VoiceRecorder on fake getUserMedia / MediaRecorder / AudioContext / SpeechRecognition: the whole state machine,
 * every way the microphone can fail, practice without recording, and clean-up of streams and object URLs.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { phoneSpeech } from '@/lib/speech/env';
import { createRecognitionClass } from '@/lib/speech/native-recognition';
import { AUDIO_NOTE, TRANSCRIPT_NOTE } from '@/lib/speech/transcriber';
import {
  FakePhone,
  FakeRecognition,
  installMedia,
  setUserAgent,
  installRecognition,
  mediaError,
  uninstallMedia,
  uninstallRecognition,
  type FakeMedia,
} from '@/lib/speech/testing';
import { noAudioNote, takeHint } from '../recorder/RecorderStates';
import { VoiceRecorder } from '../VoiceRecorder';

vi.mock('@/lib/sound', () => ({ play: vi.fn(), haptic: vi.fn() }));

let media: FakeMedia;
const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  vi.useFakeTimers();
  document.documentElement.dataset.motion = 'reduce';
  media = installMedia();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  uninstallMedia();
  uninstallRecognition();
  delete document.documentElement.dataset.motion;
});

describe('VoiceRecorder', () => {
  it('records, plays back and hands over the take only when the learner keeps it', async () => {
    const onRecorded = vi.fn();
    render(<VoiceRecorder maxSeconds={60} onRecorded={onRecorded} prompt="Describe a teacher." />);
    expect(screen.getByText('Describe a teacher.')).toBeTruthy();

    click('Start recording');
    expect(screen.getByRole('button', { name: 'Waiting for the microphone' })).toBeTruthy();
    await flush();
    expect(screen.getByRole('button', { name: 'Stop recording' })).toBeTruthy();
    expect(screen.getByText('Recording. Tap the square to stop.')).toBeTruthy();

    await flush(3200);
    expect(screen.getByText('0:03')).toBeTruthy();
    click('Stop recording');
    await flush(50);
    expect(screen.getByText('Your take')).toBeTruthy();
    const audio = document.querySelector('audio');
    expect(audio?.getAttribute('src')).toBe('blob:take-1');
    expect(onRecorded).not.toHaveBeenCalled();
    expect(media.streams[0]?.tracks[0]?.stopped).toBe(true); // the browser's recording light goes out

    click('Keep this take');
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(onRecorded).toHaveBeenCalledTimes(1);
    expect(onRecorded.mock.calls[0]?.[0]).toMatchObject({ url: 'blob:take-1', seconds: 3.2 });
  });

  it('stops by itself at the time limit', async () => {
    render(<VoiceRecorder maxSeconds={2} onRecorded={() => {}} />);
    click('Start recording');
    await flush();
    await flush(2500);
    expect(screen.getByText('Your take')).toBeTruthy();
    expect(screen.getByLabelText('Length 0:02')).toBeTruthy();
  });

  it('frees a discarded take at once and the kept one on unmount', async () => {
    const view = render(<VoiceRecorder maxSeconds={60} onRecorded={() => {}} />);
    click('Start recording');
    await flush();
    await flush(1000);
    click('Stop recording');
    await flush(50);
    click('Record again'); // take 1 was never kept
    await flush();
    expect(media.revoked).toContain('blob:take-1');
    await flush(1000);
    click('Stop recording');
    await flush(50);
    click('Keep this take');
    expect(media.revoked).not.toContain('blob:take-2');
    view.unmount();
    expect(media.revoked).toContain('blob:take-2');
  });

  it('explains a refused microphone and recovers on "Try again"', async () => {
    media.failures.push(mediaError('NotAllowedError'));
    render(<VoiceRecorder maxSeconds={60} onRecorded={() => {}} />);
    click('Start recording');
    await flush();
    expect(screen.getByRole('alert').textContent).toMatch(/Microphone access is off/);
    expect(screen.getByText(/address bar/)).toBeTruthy();
    click('Try again');
    await flush();
    expect(screen.getByRole('button', { name: 'Stop recording' })).toBeTruthy();
  });

  it('says when there is no microphone at all', async () => {
    media.failures.push(mediaError('NotFoundError'), mediaError('NotFoundError'));
    render(<VoiceRecorder maxSeconds={60} onRecorded={() => {}} />);
    click('Start recording');
    await flush();
    expect(screen.getByText('No microphone found')).toBeTruthy();
  });

  it('cancels a pending permission prompt and releases the microphone when it opens', async () => {
    let resolve: ((stream: unknown) => void) | null = null;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: () => new Promise((r) => (resolve = r)) },
    });
    const track = { stopped: false, onended: null, stop() { this.stopped = true; } };
    render(<VoiceRecorder maxSeconds={60} onRecorded={() => {}} />);
    click('Start recording');
    await flush();
    click('Cancel');
    expect(screen.getByRole('button', { name: 'Start recording' })).toBeTruthy();
    act(() => resolve?.({ getTracks: () => [track] }));
    await flush();
    expect(track.stopped).toBe(true);
    expect(screen.getByRole('button', { name: 'Start recording' })).toBeTruthy();
  });

  it('ignores a cancelled prompt that answers after the learner has started again', async () => {
    const real = navigator.mediaDevices.getUserMedia;
    let answerFirst: (() => void) | null = null;
    let calls = 0;
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: (constraints: MediaStreamConstraints) => {
          calls += 1;
          if (calls === 1) return new Promise((resolve) => (answerFirst = () => resolve(real(constraints))));
          return real(constraints);
        },
      },
    });
    render(<VoiceRecorder maxSeconds={60} onRecorded={() => {}} />);
    click('Start recording');
    await flush();
    click('Cancel');
    click('Start recording');
    await flush();
    expect(screen.getByRole('button', { name: 'Stop recording' })).toBeTruthy();

    // The first prompt is finally answered: its microphone is released and the live take carries on.
    act(() => answerFirst?.());
    await flush();
    expect(screen.getByRole('button', { name: 'Stop recording' })).toBeTruthy();
    expect(media.streams).toHaveLength(2);
    expect(media.streams[1]?.tracks[0]?.stopped).toBe(true);
    expect(media.streams[0]?.tracks[0]?.stopped).toBe(false);
  });

  it('keeps focus on the record button while it waits for the microphone', async () => {
    render(<VoiceRecorder maxSeconds={60} onRecorded={() => {}} />);
    const button = screen.getByRole('button', { name: 'Start recording' });
    button.focus();
    click('Start recording');
    const waiting = screen.getByRole('button', { name: 'Waiting for the microphone' });
    expect(waiting.getAttribute('aria-disabled')).toBe('true');
    expect(document.activeElement).toBe(waiting);
    fireEvent.click(waiting); // a second press while waiting asks for nothing new
    await flush();
    expect(screen.getByRole('button', { name: 'Stop recording' })).toBeTruthy();
  });

  it('falls back to practising without recording where recording is impossible', async () => {
    uninstallMedia();
    const onRecorded = vi.fn();
    render(<VoiceRecorder maxSeconds={90} minSeconds={30} onRecorded={onRecorded} />);
    expect(screen.getByText('Recording is not available here')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    click('Practise without recording');
    expect(screen.queryByRole('button', { name: 'Record instead' })).toBeNull();
    click('Start speaking');
    await flush(5100);
    click('I have finished');
    expect(onRecorded).toHaveBeenCalledWith({ seconds: 5 });
    expect(screen.getByText(/You spoke for 0:05/)).toBeTruthy();
  });

  it('ends practice at the hard stop, like the examiner would', async () => {
    const onRecorded = vi.fn();
    render(<VoiceRecorder maxSeconds={4} onRecorded={onRecorded} />);
    click('Practise without recording');
    click('Start speaking');
    await flush(5000);
    expect(onRecorded).toHaveBeenCalledWith({ seconds: 4 });
  });

  it('shows a live transcript where it can and keeps the final words with the take', async () => {
    installRecognition();
    const onRecorded = vi.fn();
    render(<VoiceRecorder maxSeconds={60} autoTranscribe onRecorded={onRecorded} />);
    click('Start recording');
    await flush();
    const recogniser = FakeRecognition.last;
    expect(recogniser?.started).toBe(true);
    act(() => recogniser?.results([['I would like to talk about', true], ['my teacher', false]]));
    expect(screen.getByText(/I would like to talk about/)).toBeTruthy();
    expect(screen.getByText(/my teacher/)).toBeTruthy();

    await flush(2000);
    click('Stop recording');
    act(() => {
      recogniser?.results([['I would like to talk about my teacher', true]]);
      recogniser?.end();
    });
    await flush(100);
    expect(screen.getByText('What we heard')).toBeTruthy();
    click('Keep this take');
    expect(onRecorded.mock.calls[0]?.[0]).toMatchObject({ transcript: 'I would like to talk about my teacher' });
  });

  it('tells the learner when no live transcript is possible', () => {
    render(<VoiceRecorder maxSeconds={60} autoTranscribe onRecorded={() => {}} />);
    expect(screen.getByText(/Live transcripts need Chrome or Edge/)).toBeTruthy();
  });
});

describe('VoiceRecorder in the Android app, where the learner picks a recording or the words written down', () => {
  const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/158.0 Mobile Safari/537.36';
  let phone: FakePhone;

  beforeEach(() => {
    // The WebView records with MediaRecorder; the phone's recogniser is the other way in (never both at once).
    setUserAgent(ANDROID);
    phone = new FakePhone();
    Object.defineProperty(window, 'SpeechRecognition', { value: createRecognitionClass(phone), configurable: true });
    phoneSpeech.available = true;
    phoneSpeech.requestMic = async () => true;
  });

  afterEach(() => {
    setUserAgent(null);
    delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
    phoneSpeech.available = false;
    phoneSpeech.requestMic = null;
  });

  const radio = (name: string) => screen.getByRole('radio', { name });

  it('records audio by default, so the learner can listen back, and offers the words instead', async () => {
    const onRecorded = vi.fn();
    render(<VoiceRecorder maxSeconds={60} autoTranscribe onRecorded={onRecorded} />);
    expect(radio('Record to play back').getAttribute('aria-checked')).toBe('true');
    expect(radio('Write my words').getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText(AUDIO_NOTE)).toBeTruthy();

    click('Start recording');
    await flush();
    expect(phone.starts).toHaveLength(0); // the recogniser leaves the microphone to the recording
    expect(screen.queryByRole('radiogroup')).toBeNull(); // no switching mid-take
    await flush(3000);
    click('Stop recording');
    await flush(50);
    expect(screen.getByText('Listen back, then keep it or try again.')).toBeTruthy();
    expect(document.querySelector('audio')?.getAttribute('src')).toMatch(/^blob:/);
    expect(screen.queryByText(/This browser/)).toBeNull();
    expect(screen.queryByText(/nothing to play back|no recording to play back/)).toBeNull();

    click('Keep this take');
    expect(onRecorded.mock.calls[0]?.[0].url).toMatch(/^blob:/);
    expect(onRecorded.mock.calls[0]?.[0].transcript).toBeUndefined();
  });

  it('writes the answer down once the learner picks it, and says plainly there is nothing to play', async () => {
    const onRecorded = vi.fn();
    render(<VoiceRecorder maxSeconds={60} autoTranscribe onRecorded={onRecorded} />);
    fireEvent.click(radio('Write my words'));
    expect(radio('Write my words').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(TRANSCRIPT_NOTE)).toBeTruthy();
    expect(window.localStorage.getItem('c9.speaking.capture')).toBe('words');

    click('Start recording');
    await flush();
    expect(screen.getByRole('button', { name: 'Stop recording' })).toBeTruthy();
    expect(phone.starts).toHaveLength(1);
    phone.emit('result', { text: 'My favourite teacher taught me maths' });
    await flush(4000);
    expect(screen.getByText(/My favourite teacher taught me maths/)).toBeTruthy();

    click('Stop recording');
    phone.emit('end');
    await flush(50);
    expect(screen.getByText('Your take')).toBeTruthy();
    expect(document.querySelector('audio')).toBeNull();
    expect(screen.getByText('Read what was heard, then keep it or try again.')).toBeTruthy();
    expect(screen.getByText(/written down instead of recorded, so there is nothing to play back/)).toBeTruthy();
    expect(screen.queryByText(/Listen back/)).toBeNull();
    expect(screen.queryByText(/This browser/)).toBeNull();

    click('Keep this take');
    expect(onRecorded).toHaveBeenCalledTimes(1);
    const take = onRecorded.mock.calls[0]?.[0];
    expect(take).toMatchObject({ transcript: 'My favourite teacher taught me maths' });
    expect(take.url).toBeUndefined();
    expect(take.seconds).toBeGreaterThanOrEqual(4);
  });

  it('remembers the choice on this phone, and switching back records again', () => {
    window.localStorage.setItem('c9.speaking.capture', 'words');
    render(<VoiceRecorder maxSeconds={60} autoTranscribe onRecorded={() => {}} />);
    expect(screen.getByText(TRANSCRIPT_NOTE)).toBeTruthy();
    fireEvent.click(radio('Record to play back'));
    expect(screen.getByText(AUDIO_NOTE)).toBeTruthy();
    expect(window.localStorage.getItem('c9.speaking.capture')).toBe('audio');
  });

  it('records audio with no choice to make when the screen does not want a transcript', async () => {
    window.localStorage.setItem('c9.speaking.capture', 'words');
    render(<VoiceRecorder maxSeconds={60} onRecorded={() => {}} />);
    expect(screen.queryByText(TRANSCRIPT_NOTE)).toBeNull();
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });
});

describe('take review copy', () => {
  it('promises listening back only when there is audio, and never blames a browser', () => {
    expect(takeHint({ url: 'blob:x', transcript: '' }, false)).toMatch(/^Listen back/);
    expect(takeHint({ url: '', transcript: 'I like tea' }, false)).not.toMatch(/Listen/);
    expect(takeHint({ url: '', transcript: '' }, false)).not.toMatch(/Listen/);
    expect(takeHint({ url: '', transcript: '' }, true)).toMatch(/^Kept/);
    for (const transcript of ['', 'I like tea']) expect(noAudioNote({ transcript })).not.toMatch(/browser/i);
  });
});
