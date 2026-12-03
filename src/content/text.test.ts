import { describe, expect, it } from 'vitest';
import { fitsWordLimit, matchesAnswer, normalizeAnswer, paragraphs, parseWordLimit, sentences, wordCount } from './text';

describe('wordCount', () => {
  it('counts words, treating hyphenated words and contractions as one', () => {
    expect(wordCount('The well-known study didn\'t last 10 years.')).toBe(7);
    expect(wordCount('')).toBe(0);
    expect(wordCount('  one   two\nthree ')).toBe(3);
  });
});

describe('normalizeAnswer / matchesAnswer', () => {
  it('ignores case, punctuation, hyphens and a leading article', () => {
    expect(matchesAnswer('The Car-Park.', ['car park'])).toBe(true);
    expect(matchesAnswer('a library', ['library'])).toBe(true);
    expect(matchesAnswer('library', ['the library'])).toBe(true);
    expect(matchesAnswer('libraries', ['library'])).toBe(false);
    expect(matchesAnswer('   ', ['library'])).toBe(false);
  });
  it('treats common number, money and time formats alike', () => {
    expect(normalizeAnswer('£1,250')).toBe('1250');
    expect(matchesAnswer('6:30', ['6.30'])).toBe(true);
    expect(matchesAnswer('6.30pm', ['6:30 pm'])).toBe(true);
    expect(matchesAnswer('6.30 p.m.', ['6.30 pm'])).toBe(true);
    expect(matchesAnswer('$45', ['45'])).toBe(true);
    expect(matchesAnswer('15', ['15', 'fifteen'])).toBe(true);
    expect(matchesAnswer('Fifteen', ['15', 'fifteen'])).toBe(true);
    expect(matchesAnswer('2.5', ['2.5'])).toBe(true);
    expect(matchesAnswer('25', ['2.5'])).toBe(false);
  });
  it('accepts straight or curly apostrophes', () => {
    expect(matchesAnswer('children’s farm', ["children's farm"])).toBe(true);
  });
});

describe('word limits', () => {
  it('parses IELTS rubrics', () => {
    expect(parseWordLimit('NO MORE THAN TWO WORDS AND/OR A NUMBER')).toEqual({ maxWords: 2, numberAllowed: true });
    expect(parseWordLimit('ONE WORD ONLY')).toEqual({ maxWords: 1, numberAllowed: false });
    expect(parseWordLimit('ONE WORD AND/OR A NUMBER')).toEqual({ maxWords: 1, numberAllowed: true });
    expect(parseWordLimit(undefined)).toBeNull();
    expect(parseWordLimit('Choose the correct letter')).toBeNull();
  });
  it('checks answers against the limit', () => {
    const two = { maxWords: 2, numberAllowed: true };
    expect(fitsWordLimit('car park', two)).toBe(true);
    expect(fitsWordLimit('15 car parks', two)).toBe(true);
    expect(fitsWordLimit('the big car park', two)).toBe(false);
    expect(fitsWordLimit('07700 900146', two)).toBe(true);
    expect(fitsWordLimit('6.30 pm', { maxWords: 1, numberAllowed: true })).toBe(true);
    expect(fitsWordLimit('12 May', { maxWords: 1, numberAllowed: false })).toBe(false);
    expect(fitsWordLimit('well-known', { maxWords: 1, numberAllowed: false })).toBe(true);
  });
});

describe('paragraphs and sentences', () => {
  it('splits prose', () => {
    expect(paragraphs('One.\n\nTwo.\n \nThree.')).toEqual(['One.', 'Two.', 'Three.']);
    expect(sentences('First one. Second one? Third!')).toHaveLength(3);
  });
});

describe('marking edge cases from listening content', () => {
  it('collapses spaces inside phone numbers', () => {
    expect(matchesAnswer('07700900146', ['07700 900146'])).toBe(true);
    expect(matchesAnswer('07700 900 146', ['07700 900146'])).toBe(true);
  });
  it('treats common date forms alike', () => {
    expect(matchesAnswer('21 March', ['21st of March'])).toBe(true);
    expect(matchesAnswer('March 21st', ['21 March'])).toBe(true);
    expect(matchesAnswer('21st March', ['21 march'])).toBe(true);
    expect(matchesAnswer('22 March', ['21 March'])).toBe(false);
  });
  it('accepts a time with or without am/pm when only one side gives it', () => {
    expect(matchesAnswer('10.45 am', ['10.45'])).toBe(true);
    expect(matchesAnswer('10:45', ['10.45 am'])).toBe(true);
    expect(matchesAnswer('10.45 pm', ['10.45 am'])).toBe(false);
    expect(matchesAnswer('6:30pm', ['6.30 pm'])).toBe(true);
    expect(matchesAnswer('6:30PM', ['6.30'])).toBe(true);
  });
  it('counts postcodes and reference codes as one number', () => {
    expect(fitsWordLimit('BS7 4QP', { maxWords: 1, numberAllowed: true })).toBe(true);
    expect(fitsWordLimit('TK58214', { maxWords: 1, numberAllowed: true })).toBe(true);
    expect(fitsWordLimit('21 March', { maxWords: 1, numberAllowed: true })).toBe(true);
  });
});

describe('strict article mode for grammar gaps', () => {
  it('does not forgive a missing or extra article', () => {
    expect(matchesAnswer('little', ['a little'], { strictArticles: true })).toBe(false);
    expect(matchesAnswer('a little', ['a little'], { strictArticles: true })).toBe(true);
    expect(matchesAnswer('the library', ['library'], { strictArticles: true })).toBe(false);
    expect(matchesAnswer('little', ['a little'])).toBe(true);
  });
});
