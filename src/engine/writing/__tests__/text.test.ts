import { describe, expect, it } from 'vitest';
import { normalizeForSearch } from '@/content/text';
import { findPhraseRanges, foldWithMap, mattr, paragraphSpans, segmentText, splitSentences, stripQuotations, wordTokens } from '../text';

describe('findPhraseRanges', () => {
  const text = 'Overall, the city’s  population\nrose sharply — and “green space” fell… However, OVERALL trends differ.';

  it('matches case-, quote-, dash- and whitespace-insensitively and returns offsets in the original text', () => {
    const ranges = findPhraseRanges(text, ["the city's population rose", 'and "green space" fell...', 'rose sharply - and']);
    expect(ranges.map((r) => r.phraseIndex)).toEqual([0, 1]); // the third overlaps the first and is dropped
    expect(text.slice(ranges[0]?.start, ranges[0]?.end)).toBe('the city’s  population\nrose');
    expect(text.slice(ranges[1]?.start, ranges[1]?.end)).toBe('and “green space” fell…');
  });

  it('finds the first occurrence by default and every one with { all: true }', () => {
    expect(findPhraseRanges(text, ['overall'])).toHaveLength(1);
    const all = findPhraseRanges(text, ['overall'], { all: true });
    expect(all.map((r) => text.slice(r.start, r.end))).toEqual(['Overall', 'OVERALL']);
  });

  it('keeps overlapping ranges when asked, sorted by position', () => {
    const ranges = findPhraseRanges(text, ['population rose sharply', 'the city’s population'], { dropOverlaps: false });
    expect(ranges.map((r) => r.phraseIndex)).toEqual([1, 0]);
  });

  it('leaves out phrases that are missing or empty', () => {
    const ranges = findPhraseRanges(text, ['not in the text', '', '   ', 'green space']);
    expect(ranges.map((r) => r.phraseIndex)).toEqual([3]);
  });

  it('agrees with the content validator on every model highlight style', () => {
    const answer = 'Italy and Mexico started from a much lower base. The Italian figure stood at 19% in 2000.';
    for (const phrase of ['started from a much lower base', 'THE ITALIAN FIGURE', 'stood at 19%']) {
      const [r] = findPhraseRanges(answer, [phrase]);
      expect(r).toBeDefined();
      expect(normalizeForSearch(answer.slice(r?.start, r?.end))).toBe(normalizeForSearch(phrase));
    }
  });
});

describe('foldWithMap', () => {
  it.each([
    'Plain text.',
    '  Leading and trailing   spaces  ',
    'Curly ‘quotes’ and “double” — dashes – too…',
    'Line\n\nbreaks\tand tabs',
    'ÄÖÜ upper case',
  ])('folds %j exactly like normalizeForSearch', (s) => {
    const { folded, map } = foldWithMap(s);
    expect(folded).toBe(normalizeForSearch(s));
    expect(map).toHaveLength(folded.length);
    for (const i of map) expect(i).toBeGreaterThanOrEqual(0);
  });
});

describe('segmentText', () => {
  it('covers the text without gaps or overlaps', () => {
    const text = 'One two three four five six.';
    const ranges = findPhraseRanges(text, ['two three', 'five']);
    const segments = segmentText(text, ranges);
    expect(segments.map((s) => s.text).join('')).toBe(text);
    expect(segments.filter((s) => s.range).map((s) => s.text)).toEqual(['two three', 'five']);
  });

  it('cuts a slice of the text and clips ranges to it', () => {
    const text = 'Alpha beta. Gamma delta.';
    const ranges = findPhraseRanges(text, ['beta. Gamma']);
    const segments = segmentText(text, ranges, 12, text.length);
    expect(segments.map((s) => s.text).join('')).toBe('Gamma delta.');
    expect(segments[0]?.range).not.toBeNull();
  });
});

describe('paragraphSpans', () => {
  it('splits on blank lines and reports exact offsets', () => {
    const text = '  First para\nstill first.\n\n\nSecond para.  \n \nThird.';
    const spans = paragraphSpans(text);
    expect(spans.map((s) => s.text)).toEqual(['First para\nstill first.', 'Second para.', 'Third.']);
    for (const s of spans) expect(text.slice(s.start, s.end)).toBe(s.text);
  });

  it('treats single line breaks as paragraphs when the text has no blank lines', () => {
    expect(paragraphSpans('One.\nTwo.\r\nThree.').map((s) => s.text)).toEqual(['One.', 'Two.', 'Three.']);
  });

  it('returns nothing for empty text', () => {
    expect(paragraphSpans('   \n\n ')).toEqual([]);
  });
});

describe('splitSentences', () => {
  it('does not split inside numbers, after e.g. or titles', () => {
    expect(splitSentences('Sales rose to 2.5 million in 2010. Prices, e.g. rents, fell. Mr Smith agreed.')).toEqual([
      'Sales rose to 2.5 million in 2010.',
      'Prices, e.g. rents, fell.',
      'Mr Smith agreed.',
    ]);
  });

  it('ends a sentence at "etc." only before a capital', () => {
    expect(splitSentences('Books, films etc. are cheaper. Films etc. However, music is not.')).toEqual([
      'Books, films etc. are cheaper.',
      'Films etc.',
      'However, music is not.',
    ]);
  });

  it('keeps a quoted question inside its sentence and splits on ! and ?', () => {
    expect(splitSentences("Even the question 'Where are you from?' is hard. Why? Because it is!")).toEqual([
      "Even the question 'Where are you from?' is hard.",
      'Why?',
      'Because it is!',
    ]);
  });

  it('keeps text without end punctuation as one sentence', () => {
    expect(splitSentences('Dear Sir or Madam,')).toEqual(['Dear Sir or Madam,']);
  });
});

describe('wordTokens and mattr', () => {
  it('lower-cases words, keeps inner apostrophes and hyphens and drops numbers', () => {
    expect(wordTokens('The well-known city’s 25% rise')).toEqual(['the', 'well-known', "city's", 'rise']);
  });

  it('is 1 for all-different words, low for repetition, and stable for long texts', () => {
    expect(mattr(['a', 'b', 'c'])).toBe(1);
    expect(mattr([])).toBe(0);
    expect(mattr(Array.from({ length: 120 }, () => 'same'))).toBeCloseTo(1 / 50, 5);
    const varied = Array.from({ length: 200 }, (_, i) => `w${i}`);
    expect(mattr(varied)).toBe(1);
    const cycle = Array.from({ length: 200 }, (_, i) => `w${i % 25}`);
    expect(mattr(cycle)).toBeCloseTo(0.5, 5);
  });
});

describe('stripQuotations', () => {
  it('blanks quoted speech in straight and curly quotes, keeping offsets', () => {
    const text = "A child who hears 'Well done!' learns. Teachers say “Don't stop!” and \"try again\", (‘clever’) too.";
    const out = stripQuotations(text);
    expect(out).toHaveLength(text.length);
    expect(out).not.toMatch(/Well done|Don't stop|try again|clever/);
    expect(out).toMatch(/^A child who hears {13} learns\./);
  });

  it('leaves apostrophes inside and after words alone', () => {
    const text = "The children's results and the teachers' views don't match.";
    expect(stripQuotations(text)).toBe(text);
  });
});
