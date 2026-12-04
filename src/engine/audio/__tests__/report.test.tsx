/**
 * SpeechReport and TranscriptView: what is shown with and without a transcript, the marks, evidence and controls.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SpeechReport } from '../SpeechReport';
import { TranscriptView } from '../TranscriptView';
import { speakable } from '../report/ReportParts';
import { SCENARIO, SPEAKERS, TURNS } from './fixtures';

afterEach(cleanup);

const ANSWER =
  "Um, I'd like to talk about my maths teacher, who taught me when I was fourteen. She was, you know, strict at first, " +
  'but she made the lessons fun. For example, she used puzzles to explain algebra, so we never felt bored. ' +
  "I I remember one time she stayed after class to help me. That's why I chose engineering later on.";

describe('SpeechReport', () => {
  it('shows time, pace, fillers, variety, linkers and the marked transcript', () => {
    const { container } = render(<SpeechReport transcript={ANSWER} seconds={30} target={2} />);
    expect(screen.getByText('Not a band score')).toBeTruthy();
    expect(screen.getByText('Speaking time')).toBeTruthy();
    expect(screen.getByText('Too short')).toBeTruthy();
    expect(screen.getByRole('img', { name: /^Pace \d+ words a minute/ })).toBeTruthy();
    expect(screen.getByText('Fillers')).toBeTruthy();
    expect(screen.getByText('Vocabulary variety')).toBeTruthy();
    expect(screen.getByText('Linking words')).toBeTruthy();
    expect(container.querySelector('[data-kind="filler"]')?.textContent?.toLowerCase()).toBe('um');
    expect(container.querySelector('[data-kind="linker"]')).not.toBeNull();
    expect(container.querySelector('[data-kind="repeat"]')).not.toBeNull();
    expect(screen.queryByLabelText('Or type what you said')).toBeNull();
  });

  it('hides pace when the length is unknown and range-like measures for very short answers', () => {
    const { rerender } = render(<SpeechReport transcript={ANSWER} seconds={0} />);
    expect(screen.queryByRole('img', { name: /^Pace/ })).toBeNull();
    rerender(<SpeechReport transcript="Yes, I think so." seconds={3} />);
    expect(screen.queryByText('Vocabulary variety')).toBeNull();
    expect(screen.getByText('Say a little more')).toBeTruthy();
  });

  it('shows time and pauses without a transcript, and analyses a typed answer on request', () => {
    const activity = { totalSeconds: 60, speakingSeconds: 42, phonationRatio: 0.7, pauses: 12, pausesPerMinute: 12, longPauses: 1, longestPause: 1.8, verdict: 'flowing' as const };
    render(<SpeechReport seconds={95} target={2} activity={activity} />);
    expect(screen.getByText('1:35')).toBeTruthy();
    expect(screen.getByText('On target')).toBeTruthy();
    expect(screen.getByText('70%')).toBeTruthy();
    expect(screen.queryByText('Fillers')).toBeNull();
    const analyse = screen.getByRole('button', { name: 'Analyse my answer' });
    expect(analyse).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('Or type what you said'), { target: { value: ANSWER } });
    fireEvent.click(analyse);
    expect(screen.getByText('Fillers')).toBeTruthy();
    expect(screen.getByText(/from your typed answer/)).toBeTruthy();

    // A typo is one tap from fixed: the draft comes back for editing.
    fireEvent.click(screen.getByRole('button', { name: 'Edit my answer' }));
    expect(screen.queryByText('Fillers')).toBeNull();
    expect((screen.getByLabelText('Or type what you said') as HTMLTextAreaElement).value).toBe(ANSWER);
  });

  it('lists common slips to say differently, with a note that the transcript can mishear', () => {
    render(<SpeechReport transcript="I think people thinks too much about money. We discussed about it in class yesterday." seconds={20} />);
    expect(screen.getByText('Things to say differently')).toBeTruthy();
    expect(screen.getByText('thinks', { selector: 'del' })).toBeTruthy();
    expect(screen.getByText('think', { selector: 'ins' })).toBeTruthy();
    expect(screen.getByText('discussed about', { selector: 'del' })).toBeTruthy();
    expect(screen.getByText(/transcription can mishear words/)).toBeTruthy();
  });

  it('says quietly when it finds no common slips, without calling the answer error-free', () => {
    render(<SpeechReport transcript={ANSWER} seconds={30} />);
    expect(screen.getByText(/No common slips found\. This check only knows common mistakes/)).toBeTruthy();
  });

  it('gives "I" its capital back in linker chips', () => {
    expect(speakable('i think')).toBe('I think');
    expect(speakable("as far as i'm concerned")).toBe("as far as I'm concerned");
    expect(speakable('in the end')).toBe('in the end');
  });
});

describe('TranscriptView', () => {
  it('shows speakers, the introduction, the playing turn and the evidence', () => {
    const { container } = render(<TranscriptView scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} activeTurn={2} highlightQuote="runs on tuesdays" />);
    expect(screen.getByRole('list', { name: 'Speakers' }).textContent).toMatch(/Callum Reid.*Amara/);
    expect(screen.getByText(SCENARIO)).toBeTruthy();
    expect(container.querySelector('[aria-current="true"]')?.getAttribute('data-turn')).toBe('2');
    const mark = container.querySelector('mark[data-evidence]');
    expect(mark?.textContent).toBe('Evidence: runs on Tuesdays');
  });

  it('groups consecutive turns by the same speaker under one name', () => {
    const turns = [
      { speaker: 'A', text: 'One.' },
      { speaker: 'A', text: 'Two.' },
      { speaker: 'B', text: 'Three.' },
    ];
    render(<TranscriptView speakers={SPEAKERS} script={turns} hideLegend />);
    expect(screen.getAllByText('Callum Reid')).toHaveLength(1);
    expect(screen.getAllByText('Amara')).toHaveLength(1);
  });

  it('offers "Play from here" for each turn and the introduction', () => {
    const onPlayFrom = vi.fn();
    render(<TranscriptView scenario={SCENARIO} speakers={SPEAKERS} script={TURNS} onPlayFrom={onPlayFrom} />);
    const buttons = screen.getAllByRole('button', { name: /^Play from turn \d+, / });
    expect(buttons).toHaveLength(TURNS.length);
    // Each one names its turn and speaker, even inside a group where the visible name is not repeated.
    fireEvent.click(screen.getByRole('button', { name: 'Play from turn 3, Callum Reid' }));
    expect(onPlayFrom).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByRole('button', { name: 'Play from the introduction' }));
    expect(onPlayFrom).toHaveBeenCalledWith(-1);
  });

  it('copes with an empty script', () => {
    render(<TranscriptView speakers={[]} script={[]} />);
    expect(screen.getByText('No transcript yet')).toBeTruthy();
  });
});
