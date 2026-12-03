import { describe, expect, it } from 'vitest';
import { chunkSpans, chunkText, estimateSeconds, MAX_CHUNK_CHARS, maxCharsForRate, normaliseForSpeech } from './text';

const words = (text: string) => text.split(/\s+/).filter(Boolean);

describe('chunkText', () => {
  it('keeps short text in one piece', () => {
    expect(chunkText('Good morning. How can I help you today?')).toEqual(['Good morning. How can I help you today?']);
  });

  it('returns nothing for empty or blank text', () => {
    expect(chunkText('')).toEqual([]);
    expect(chunkText('   \n  ')).toEqual([]);
  });

  it('packs whole sentences up to the limit and never loses or reorders a word', () => {
    const text =
      'Welcome to the Riverside Leisure Centre. My name is Priya and I will be showing you around this morning. ' +
      'We will start in the main hall, which was rebuilt two years ago after the flood. After that we will visit the ' +
      'pool, the climbing wall and finally the cafe on the first floor. Please keep your visitor badge with you at ' +
      'all times. If you have any questions, do ask as we go along!';
    const chunks = chunkText(text);
    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(MAX_CHUNK_CHARS);
      expect(chunk).toMatch(/[.!?]$/); // every boundary falls on a sentence end
    }
    expect(words(chunks.join(' '))).toEqual(words(text));
  });

  it('puts two short sentences in one chunk and starts a new chunk when the next will not fit', () => {
    const a = 'A'.repeat(80) + '.';
    const b = 'B'.repeat(80) + '.';
    const c = 'C'.repeat(80) + '.';
    expect(chunkText(`${a} ${b} ${c}`)).toEqual([`${a} ${b}`, c]);
  });

  it('does not treat titles, initials, decimals or mid-sentence abbreviations as sentence ends', () => {
    const text = `${'x'.repeat(80)} with Dr. Hartley and Mrs. J. K. Patel at 9 p.m. on Friday, e.g. for about 2.5 hours. ${'Y'.repeat(100)} end.`;
    const chunks = chunkText(text);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toMatch(/for about 2\.5 hours\.$/);
    expect(chunks[0]).toContain('Dr. Hartley and Mrs. J. K. Patel at 9 p.m. on Friday');
  });

  it('breaks an over-long sentence after a comma when it can', () => {
    const text =
      'When I first moved to the city I found the noise very difficult to live with, especially at night when the ' +
      'buses ran past my window, but after a few months I hardly noticed it at all, and now I find the countryside ' +
      'almost too quiet whenever I go back to visit my parents for the weekend';
    const chunks = chunkText(text, 120);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) expect(chunk.length).toBeLessThanOrEqual(120);
    for (const chunk of chunks.slice(0, -1)) expect(chunk).toMatch(/,$/);
    expect(words(chunks.join(' '))).toEqual(words(text));
  });

  it('breaks at a space, never inside a word, when there is no punctuation', () => {
    const text = Array.from({ length: 80 }, (_, i) => `word${i}`).join(' ');
    const chunks = chunkText(text, 60);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(60);
      expect(chunk).toMatch(/^word\d+( word\d+)*$/);
    }
    expect(words(chunks.join(' '))).toEqual(words(text));
  });

  it('hard-splits a single word that is longer than the limit rather than looping for ever', () => {
    const chunks = chunkText('z'.repeat(250), 100);
    expect(chunks.map((c) => c.length)).toEqual([100, 100, 50]);
  });

  it('does not pause in the middle of a spelled-out name', () => {
    const text = `${'The surname you need to write on the form for the booking is spelled like this and it is'} H, A, R, T, L, E, Y, and the first name is Joanna`;
    const chunks = chunkText(text, 100);
    expect(chunks.some((c) => c.includes('H, A, R, T, L, E, Y,'))).toBe(true);
  });

  it('splits on line breaks as well as full stops', () => {
    const a = 'First line that is reasonably long so the two cannot share a chunk at all no matter what';
    const b = 'Second line that is also reasonably long so the two cannot share a chunk at all, honestly';
    expect(chunkText(`${a}\n${b}`, 100)).toEqual([a, b]);
  });

  it('reports spans that cover the text in order', () => {
    const text = 'One sentence here. Another sentence there. And a third one to finish with.';
    const spans = chunkSpans(text, 30);
    expect(spans[0]?.start).toBe(0);
    expect(spans[spans.length - 1]?.end).toBe(text.length);
    for (let i = 1; i < spans.length; i += 1) expect(spans[i]?.start).toBe(spans[i - 1]?.end);
  });

  it('uses smaller chunks for slower speech so each stays under the engine cut-off', () => {
    expect(maxCharsForRate(1)).toBe(180);
    expect(maxCharsForRate(1.2)).toBe(180);
    expect(maxCharsForRate(0.7)).toBe(126);
    expect(maxCharsForRate(0.1)).toBe(90);
    // The longest chunk at the slowest setting still takes well under 15 seconds.
    expect(estimateSeconds('a'.repeat(maxCharsForRate(0.7)), 0.7)).toBeLessThan(14);
    expect(estimateSeconds('a'.repeat(maxCharsForRate(1)), 1)).toBeLessThan(14);
  });
});

describe('normaliseForSpeech', () => {
  const cases: [string, string, string][] = [
    ['spelled-out names become separate letters', "That's H-A-R-T-L-E-Y.", "That's H, A, R, T, L, E, Y."],
    ['lower-case spellings too', 'it is j-o-n-e-s, like the singer', 'it is J, O, N, E, S, like the singer'],
    ['letters and digits in a postcode', 'The postcode is B-S-8 4-T-G-2.', 'The postcode is B, S, 8 4, T, G, 2.'],
    ['ordinary hyphenated words are untouched', 'A well-known T-shirt shop sells X-ray e-mail A-level kits.', 'A well-known T-shirt shop sells X-ray e-mail A-level kits.'],
    ['two-part codes are untouched', 'Take a 3-D map on the B-2 bus.', 'Take a 3-D map on the B-2 bus.'],
    // Real listening scripts: the spelling is the answer, so every letter must be heard on its own.
    ['"double" inside a spelling', 'Yarrow is spelt Y-A-double R-O-W, like the flower.', 'Yarrow is spelt Y, A, double R, O, W, like the flower.'],
    ['a short group that carries a spelling on', "Sure. P-E-N-H-A, double L, O-W. It's Cornish.", "Sure. P, E, N, H, A, double L, O, W. It's Cornish."],
    ['a spelling that starts with "double"', 'It is double-barrelled: Double L-O-Y-D.', 'It is double-barrelled: double L, O, Y, D.'],
    ['a lone pair of letters is spelled', 'Most words have Q-U, but not this one.', 'Most words have Q, U, but not this one.'],
    ['a spelled letter D or T keeps its capital', 'It ends in E-D-T.', 'It ends in E, D, T.'],
    ['letter ranges in instructions', 'Choose TWO letters, A-E. Paragraphs B-G and the A-Z.', 'Choose TWO letters, A to E. Paragraphs B to G and the A to Z.'],
    ['number ranges with hyphens', 'For 2-3 days, Questions 8-9, in 2019-20.', 'For 2 to 3 days, Questions 8 to 9, in 2019 to 20.'],
    ['time ranges with hyphens', 'Mondays 6:30-8:30 and 10:15-11:30.', 'Mondays 6:30 to 8:30 and 10:15 to 11:30.'],
    ['scores, phone numbers and dates keep their hyphens', 'It ended 3-1. Call 0161-555-0123 on 12-05-2024.', 'It ended 3-1. Call 0161-555-0123 on 12-05-2024.'],
    ['money is left natural', 'That comes to £12.50, or $15 and 5% off.', 'That comes to £12.50, or $15 and 5% off.'],
    ['common abbreviations are left natural', 'Dr Smith and Mr. Jones, e.g. at 9 a.m., etc.', 'Dr Smith and Mr. Jones, e.g. at 9 a.m., etc.'],
    ['British dotted times become times', 'The tour leaves at 9.30 a.m. and returns by 4.15.', 'The tour leaves at 9:30 a.m. and returns by 4:15.'],
    ['decimals after "at" that are not times stay decimals', 'Interest stood at 4.75 and prices at 2.50 pounds.', 'Interest stood at 4.75 and prices at 2.50 pounds.'],
    ['markdown marks are removed', 'This is **really** _important_ and `fixed`.', 'This is really important and fixed.'],
    ['stage directions in brackets are removed', '[pause] Hello there. [laughs] Right.', 'Hello there. Right.'],
    ['an ellipsis becomes a pause', 'Well... I think so… maybe.', 'Well, I think so, maybe.'],
    ['a trailing ellipsis becomes a full stop', 'I am not sure...', 'I am not sure.'],
    ['dashes become pauses', 'It was late — far too late – to call.', 'It was late, far too late, to call.'],
    ['number ranges are spoken as ranges', 'Groups of 10–12 people, ages 5 – 7.', 'Groups of 10 to 12 people, ages 5 to 7.'],
    ['slashes and ampersands are spoken', 'Bring a pen and/or pencil & paper.', 'Bring a pen and or pencil and paper.'],
    ['curly quotes are straightened', '“Don’t worry,” she said.', '"Don\'t worry," she said.'],
    ['emoji are dropped', 'Great job 🎉 see you soon 😀', 'Great job see you soon'],
    ['html tags are dropped', 'This is <b>bold</b> text.', 'This is bold text.'],
    ['bullets and line breaks become sentences', 'You should say:\n- where it is\n- when you went', 'You should say: where it is. when you went'],
    ['units are spoken', 'It reached 30°C over 15 km² today.', 'It reached 30 degrees Celsius over 15 square kilometres today.'],
    ['whitespace is collapsed', '  Hello   there ,  friend  ', 'Hello there, friend'],
  ];
  it.each(cases)('%s', (_name, input, expected) => {
    expect(normaliseForSpeech(input)).toBe(expected);
  });

  it('removes invisible characters and odd spaces', () => {
    expect(normaliseForSpeech('soft\u00ADhyphen zero\u200Bwidth no\u00A0break')).toBe('softhyphen zerowidth no break');
  });

  it('copes with empty and non-string input', () => {
    expect(normaliseForSpeech('')).toBe('');
    expect(normaliseForSpeech(undefined as unknown as string)).toBe('');
  });

  it('is stable when applied twice', () => {
    const once = normaliseForSpeech("That's H-A-R-T-L-E-Y... at 9.30 a.m. — bring £12.50 & a pen/pencil.");
    expect(normaliseForSpeech(once)).toBe(once);
  });
});

describe('estimateSeconds', () => {
  it('is zero for nothing and grows with length', () => {
    expect(estimateSeconds('')).toBe(0);
    expect(estimateSeconds('Hello.')).toBeGreaterThan(0);
    expect(estimateSeconds('word '.repeat(100))).toBeGreaterThan(estimateSeconds('word '.repeat(50)));
  });

  it('lands near natural speaking speed: about 150 to 180 words a minute at rate 1', () => {
    const text = Array.from({ length: 160 }, () => 'table').join(' ') + '.';
    const seconds = estimateSeconds(text, 1);
    expect(seconds).toBeGreaterThan(50);
    expect(seconds).toBeLessThan(70);
  });

  it('scales with rate and adds time for pauses', () => {
    const text = 'This is a sentence. This is another, with a comma. And a third.';
    expect(estimateSeconds(text, 0.5)).toBeCloseTo(estimateSeconds(text, 1) * 2, 0);
    expect(estimateSeconds(text, 1)).toBeGreaterThan(estimateSeconds(text.replace(/[.,]/g, ' '), 1));
  });
});
