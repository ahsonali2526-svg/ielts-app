/**
 * ScriptPlayer where speech cannot play. Kept in its own file: the speech module caches voices per module
 * instance, and these tests need a device that has none.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installSpeech, uninstallSpeech } from '@/lib/speech/testing';
import { ScriptPlayer } from '../ScriptPlayer';
import { SCENARIO, SPEAKERS, TURNS } from './fixtures';

const flush = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  document.documentElement.dataset.motion = 'reduce';
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  uninstallSpeech();
  delete document.documentElement.dataset.motion;
});

describe('ScriptPlayer without speech', () => {
  it('explains kindly and offers the transcript when the browser cannot speak', async () => {
    const onFallback = vi.fn();
    const onEnded = vi.fn();
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="exam" onFallback={onFallback} onEnded={onEnded} />);
    expect(screen.getByText('This browser cannot play the recording')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Try playing anyway/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Read the transcript instead/ }));
    expect(onFallback).toHaveBeenCalledWith('unsupported');
    expect(screen.getByRole('region', { name: 'Transcript' })).toBeTruthy();
    expect(screen.getByText(TURNS[1]?.text ?? '')).toBeTruthy();

    // Exam mode: finishing the reading stands in for the end of the recording, so the activity can go on.
    fireEvent.click(screen.getByRole('button', { name: 'I have finished reading' }));
    expect(onEnded).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Marked as read' })).toHaveProperty('disabled', true);
    await flush();
  });

  it('says when no English voice is listed, then still lets the learner try', async () => {
    const synth = installSpeech(); // the engine exists but lists no voices (headless Chromium)
    render(<ScriptPlayer scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} mode="practice" />);
    await flush(3000); // loadVoices gives up after 2.5 s
    expect(screen.getByText('No English voice found on this device')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Try playing anyway/ }));
    await flush(20);
    expect(synth.texts[0]).toContain('You will hear');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(screen.getByText('Now speaking')).toBeTruthy();
    expect(screen.getAllByText(/Default voice/).length).toBeGreaterThan(0);
  });

  it('shows a friendly empty state for a set with no script', async () => {
    installSpeech();
    render(<ScriptPlayer speakers={SPEAKERS} script={[]} mode="practice" />);
    await flush(3000);
    expect(screen.getByText('No recording here yet')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Play|Sound check/ })).toBeNull();
  });
});
