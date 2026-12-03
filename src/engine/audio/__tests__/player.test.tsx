/**
 * ScriptPlayer on a fake speech engine with voices: exam and practice state machines, controls, clean-up.
 */
import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installSpeech, uninstallSpeech, type FakeSynth, type FakeUtterance } from '@/lib/speech/testing';
import { useProfile } from '@/store';
import { ScriptPlayer, type ScriptPlayerHandle } from '../ScriptPlayer';
import { SCENARIO, SPEAKERS, TURNS, VOICES } from './fixtures';

let synth: FakeSynth;
// Each test's fake clock starts well after the last one ended: the speech module remembers when it last cancelled.
let clock = Date.now();
const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const last = (): FakeUtterance | undefined => synth.spoken[synth.spoken.length - 1];

beforeEach(() => {
  clock += 10_000_000;
  vi.useFakeTimers({ now: clock });
  document.documentElement.dataset.motion = 'reduce';
  synth = installSpeech();
  synth.setVoices(VOICES);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  uninstallSpeech();
  delete document.documentElement.dataset.motion;
  useProfile.getState().updateSettings({ ttsRate: 1, ttsAccent: 'auto' });
});

describe('ScriptPlayer, exam mode', () => {
  it('waits at the start gate, then plays once with no controls and reports the end', async () => {
    const onEnded = vi.fn();
    const onTurn = vi.fn();
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="exam" onEnded={onEnded} onTurn={onTurn} />);
    await flush();
    expect(screen.getByText('Ready when you are')).toBeTruthy();
    expect(synth.spoken).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
    expect(synth.texts[0]).toBe(SCENARIO); // speech starts inside the click, as iOS requires
    expect(screen.getByText('Listen carefully')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Next turn|Previous turn/ })).toBeNull();
    expect(onTurn).toHaveBeenCalledWith(-1);

    await flush(60_000);
    expect(onTurn.mock.calls.map((c) => c[0])).toEqual([-1, 0, 1, 2, 3]);
    expect(onEnded).toHaveBeenCalledTimes(1);
    expect(screen.getByText('That is the end of the recording')).toBeTruthy();
  });

  it('gives each speaker a voice of the right gender, the narrator a British one', async () => {
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="exam" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
    await flush(60_000);
    const voiceOf = (text: string) => synth.spoken.find((u) => u.text.startsWith(text))?.voice?.name;
    expect(voiceOf('You will hear')).toBeDefined();
    expect(voiceOf('Good afternoon')).toBe('Daniel'); // the male receptionist
    expect(voiceOf('Hello, I would')).toBe('Karen'); // the Australian caller
  });

  it('respects the learner’s accent setting over the script', async () => {
    useProfile.getState().updateSettings({ ttsAccent: 'american' });
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="exam" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
    await flush(60_000);
    expect(synth.spoken.find((u) => u.text.startsWith('Hello, I would'))?.voice?.name).toBe('Samantha');
  });

  it('offers to carry on after an interruption, and skips the gate with autoStart', async () => {
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="exam" autoStart />);
    await flush(20);
    expect(screen.getByText('Listen carefully')).toBeTruthy();
    expect(synth.texts[0]).toBe(SCENARIO);

    // Something else takes the speaker (another tab, a word button): the session pauses quietly.
    const { stopSpeaking } = await import('@/lib/speech');
    act(() => stopSpeaking());
    await flush(20);
    expect(screen.getByText(/The recording was paused/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Carry on' }));
    await flush(20);
    expect(screen.getByText('Listen carefully')).toBeTruthy();
  });

  it('keeps playing when the parent re-renders with equal arrays, and starts fresh for a new recording', async () => {
    const view = render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="exam" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
    await flush(50);
    const cancels = synth.cancels;
    // A parent that rebuilds its arrays on every render (onTurn -> setState) must not restart the speech.
    view.rerender(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS.map((s) => ({ ...s }))} script={TURNS.map((t) => ({ ...t }))} mode="exam" />);
    await flush(20);
    expect(synth.cancels).toBe(cancels);
    expect(screen.getByText('Listen carefully')).toBeTruthy();

    // A different set in the same mounted player: speech stops and the exam gate comes back.
    const next = [{ speaker: 'A', text: 'Welcome to the museum tour.' }];
    view.rerender(<ScriptPlayer scenario="You will hear a guide." speakers={SPEAKERS} script={next} mode="exam" />);
    await flush(20);
    expect(synth.cancels).toBeGreaterThan(cancels);
    expect(screen.getByText('Ready when you are')).toBeTruthy();
    const spoken = synth.spoken.length;
    await flush(30_000);
    expect(synth.spoken.length).toBe(spoken);
  });

  it('returns to the gate when stopped from outside', async () => {
    const ref = createRef<ScriptPlayerHandle>();
    render(<ScriptPlayer ref={ref} scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="exam" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
    await flush(50);
    act(() => ref.current?.stop());
    await flush(20);
    // Not "Carry on": stop() rewinds, so the honest next step is to start from the top.
    expect(screen.getByText('Ready when you are')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Carry on' })).toBeNull();
  });

  it('stops speaking when it unmounts', async () => {
    const view = render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="exam" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Start recording' }));
    await flush(50);
    const spoken = synth.spoken.length;
    const cancels = synth.cancels;
    view.unmount();
    expect(synth.cancels).toBeGreaterThan(cancels);
    await flush(60_000);
    expect(synth.spoken.length).toBe(spoken);
  });
});

describe('ScriptPlayer, practice mode', () => {
  it('plays, pauses, resumes and changes speed', async () => {
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="practice" />);
    await flush();
    expect(screen.getByText('First up')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(synth.texts[0]).toBe(SCENARIO);
    expect(screen.getByText('Now speaking')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await flush(20);
    expect(screen.getByRole('button', { name: 'Resume' })).toBeTruthy();
    expect(screen.getByText('Paused on')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: '1.2x' }));
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await flush(80);
    expect(last()?.rate).toBeCloseTo(1.2 * 0.97, 5); // the narrator reads a touch slower than the speakers
  });

  it('skips between turns and seeks from the speaker timeline', async () => {
    const onTurn = vi.fn();
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="practice" onTurn={onTurn} />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await flush(20);
    fireEvent.click(screen.getByRole('button', { name: 'Next turn' }));
    await flush(100);
    expect(onTurn).toHaveBeenLastCalledWith(0);
    expect(last()?.text).toBe(TURNS[0]?.text);
    expect(screen.getByText('Turn 1 of 4')).toBeTruthy();

    const slider = screen.getByRole('slider', { name: 'Position in the recording' });
    fireEvent.keyDown(slider, { key: 'End' });
    await flush(100);
    expect(onTurn).toHaveBeenLastCalledWith(3);
    expect(screen.getByText('Turn 4 of 4')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Previous turn' }));
    await flush(100);
    expect(onTurn).toHaveBeenLastCalledWith(2);
  });

  it('plays from a turn through its imperative handle (for a transcript’s "Play from here")', async () => {
    const ref = createRef<ScriptPlayerHandle>();
    render(<ScriptPlayer ref={ref} scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="practice" />);
    await flush();
    act(() => ref.current?.playFrom(2));
    await flush(20);
    expect(synth.texts[0]).toBe(TURNS[2]?.text);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
  });

  it('stops when the route changes under it, but not for a search-param change on the same screen', async () => {
    function Next() {
      const navigate = useNavigate();
      return (
        <>
          <button type="button" onClick={() => navigate('/listening/a?q=3')}>
            Question 3
          </button>
          <button type="button" onClick={() => navigate('/listening/b')}>
            Next set
          </button>
        </>
      );
    }
    render(
      <MemoryRouter initialEntries={['/listening/a']}>
        <Routes>
          <Route
            path="/listening/:id"
            element={
              <>
                <ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="practice" />
                <Next />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await flush(20);
    const cancels = synth.cancels;
    fireEvent.click(screen.getByRole('button', { name: 'Question 3' }));
    await flush(20);
    expect(synth.cancels).toBe(cancels);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Next set' }));

    await flush(20);
    expect(synth.cancels).toBeGreaterThan(cancels);
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });

  it('shows a failing engine inline with a way to the transcript', async () => {
    synth.behaviour = () => ({ error: 'synthesis-failed' });
    const onFallback = vi.fn();
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="practice" onFallback={onFallback} />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await flush(10_000);
    expect(screen.getByRole('alert').textContent).toMatch(/No voice is available/);
    fireEvent.click(screen.getByRole('button', { name: 'Read the transcript' }));
    expect(onFallback).toHaveBeenCalledWith('error');
    expect(screen.getByRole('region', { name: 'Transcript' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to the audio' }));
    expect(screen.queryByRole('region', { name: 'Transcript' })).toBeNull();
  });

  it('reports a failed sound check from the header without a visible status line', async () => {
    synth.behaviour = () => ({ error: 'synthesis-failed' });
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="practice" />);
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Sound check' }));
    await flush(10_000);
    const status = screen.getAllByRole('status').find((el) => /voice|sound/i.test(el.textContent ?? ''));
    expect(status?.className).toMatch(/sr-only/);
    expect(status?.textContent).toMatch(/No voice is available|No sound came out/);
  });
});
