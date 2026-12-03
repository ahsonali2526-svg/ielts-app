import { describe, expect, it } from 'vitest';
import type { MistakeItem, SpellingItem, VocabItem } from '@/content';
import deckJson from '@/content/data/vocab/topic-environment.json';
import spellingJson from '@/content/data/vocab/spelling-1.json';
import mistakesJson from '@/content/data/grammar/mistakes-1.json';
import {
  checkSpelling, errorRounds, guessLetter, guessWords, letterMarks, maskWord, scramble, scrambleRounds, spellingRounds,
  startGuess, synonymRounds,
} from './rounds';
import { hideWord, norm } from './text';

const deck = (deckJson as { items: VocabItem[] }).items;
const spelling = (spellingJson as { items: SpellingItem[] }).items;
const mistakes = (mistakesJson as { items: MistakeItem[] }).items;

describe('synonymRounds (real deck)', () => {
  const rounds = synonymRounds(deck, 20, 'syn');
  it('builds four-option rounds with exactly one listed synonym', () => {
    expect(rounds.length).toBeGreaterThanOrEqual(15);
    for (const r of rounds) {
      expect(r.options).toHaveLength(4);
      expect(new Set(r.options.map(norm)).size).toBe(4);
      const syns = r.synonyms.map(norm);
      const right = r.options.filter((o) => syns.includes(norm(o)));
      expect(right).toHaveLength(1);
      expect(norm(r.options[r.answer] ?? '')).toBe(norm(right[0] ?? ''));
      expect(r.options.map(norm)).not.toContain(norm(r.word));
    }
  });
  it('is seeded and empty for tiny pools', () => {
    expect(synonymRounds(deck, 5, 'syn')).toEqual(rounds.slice(0, 5));
    expect(synonymRounds(deck.slice(0, 2), 5, 'x')).toEqual([]);
  });
});

describe('spelling', () => {
  it('builds rounds with the word hidden in the clue', () => {
    const rounds = spellingRounds(spelling, 10, 1);
    expect(rounds).toHaveLength(10);
    for (const r of rounds) if (r.word.length >= 4 && !r.word.includes(' ')) expect(r.clue.toLowerCase()).not.toMatch(new RegExp(`\\b${r.word.toLowerCase()}\\b`));
  });
  it('checks strictly on letters and forgivingly on case and spaces', () => {
    expect(checkSpelling(' Necessary ', 'necessary')).toBe(true);
    expect(checkSpelling('neccessary', 'necessary')).toBe(false);
    expect(checkSpelling('', '')).toBe(false);
    expect(checkSpelling('a  lot', 'a lot')).toBe(true);
    expect(checkSpelling('it’s', "it's")).toBe(true);
  });
  it('marks letters position by position', () => {
    expect(letterMarks('seperate', 'separate').map((m) => m.ok)).toEqual([true, true, true, false, true, true, true, true]);
  });
});

describe('cloud catcher guessing', () => {
  it('picks plain 4-10 letter words with the word hidden in the clue', () => {
    const words = guessWords(deck, 8, 'g');
    expect(words.length).toBe(8);
    for (const w of words) expect(w.word).toMatch(/^[a-z]{4,10}$/);
  });
  it('reveals hits, counts misses and ends', () => {
    let s = startGuess('Cloud', 2);
    let r = guessLetter(s, 'l');
    expect(r.outcome).toBe('hit');
    expect(maskWord(r.state)).toEqual([null, 'l', null, null, null]);
    expect(guessLetter(r.state, 'L').outcome).toBe('ignored');
    expect(guessLetter(r.state, '3').outcome).toBe('ignored');
    r = guessLetter(r.state, 'z');
    expect(r.state.misses).toBe(1);
    s = guessLetter(r.state, 'q').state;
    expect(s.status).toBe('lost');
    expect(maskWord(s)).toEqual(['c', 'l', 'o', 'u', 'd']);
    expect(guessLetter(s, 'c').outcome).toBe('ignored');
    let w = startGuess('aab');
    w = guessLetter(w, 'a').state;
    const last = guessLetter(w, 'b');
    expect(last.state.status).toBe('won');
    expect(guessLetter(startGuess('aab'), 'a').found).toBe(2);
  });
});

describe('scramble', () => {
  it('never returns the word itself when it can differ', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(scramble('ab', i).join('')).toBe('ba');
      const s = scramble('climate', i);
      expect(s.join('')).not.toBe('climate');
      expect([...s].sort().join('')).toBe([...'climate'].sort().join(''));
    }
    expect(scramble('aaa', 1)).toEqual(['a', 'a', 'a']);
  });
  it('builds rounds of plain 5-10 letter words', () => {
    const rounds = scrambleRounds(deck, 8, 's');
    expect(rounds).toHaveLength(8);
    for (const r of rounds) expect(r.word.length).toBeGreaterThanOrEqual(5);
  });
});

describe('errorRounds (real mistakes bank)', () => {
  it('puts the correct sentence in one of the two places', () => {
    const rounds = errorRounds(mistakes, 30, 'e');
    expect(rounds).toHaveLength(30);
    const places = new Set(rounds.map((r) => r.answer));
    expect(places.size).toBe(2);
    for (const r of rounds) {
      const item = mistakes.find((m) => m.id === r.id);
      expect(r.options[r.answer]).toBe(item?.right);
      expect(r.options[1 - r.answer]).toBe(item?.wrong);
    }
  });
});

describe('hideWord', () => {
  it('blanks the word and its inflections', () => {
    expect(hideWord('Pollution pollutes rivers.', 'pollute')).toBe('____ ____ rivers.');
    expect(hideWord('a short clue', 'an')).toBe('a short clue');
  });
});
