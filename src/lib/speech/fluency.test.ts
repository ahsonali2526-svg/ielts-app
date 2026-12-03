import { describe, expect, it } from 'vitest';
import {
  analyseActivity,
  analyseSpeech,
  annotateTranscript,
  countSpokenWords,
  LINKER_GROUPS,
  LINKER_ORDER,
  mattr,
  PACE,
  paceVerdict,
  paceZone,
  scoreTimings,
  TIMING_TARGETS,
  type SpeechAnalysis,
} from './fluency';

/** `n` different words: "w0 w1 w2 ...". */
const distinct = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ');
/** `n` words cycling through `types` different words. */
const cycle = (types: number, n: number) => Array.from({ length: n }, (_, i) => `w${i % types}`);
const fillerMap = (a: SpeechAnalysis) => Object.fromEntries(a.fillers.map((f) => [f.word, f.count]));
const linkersIn = (a: SpeechAnalysis) => a.linkers.flatMap((g) => g.used.map((u) => `${g.group}:${u.phrase}`));

describe('pace', () => {
  it('uses the researched comfort zone of 110 to 160 words a minute', () => {
    expect(PACE.min).toBe(110);
    expect(PACE.max).toBe(160);
  });

  it('paceVerdict boundaries', () => {
    expect(paceVerdict(0)).toBe('too slow');
    expect(paceVerdict(109)).toBe('too slow');
    expect(paceVerdict(110)).toBe('good');
    expect(paceVerdict(135)).toBe('good');
    expect(paceVerdict(160)).toBe('good');
    expect(paceVerdict(161)).toBe('too fast');
  });

  it('paceZone boundaries', () => {
    expect(paceZone(89)).toBe('slow');
    expect(paceZone(90)).toBe('careful');
    expect(paceZone(109)).toBe('careful');
    expect(paceZone(110)).toBe('comfortable');
    expect(paceZone(160)).toBe('comfortable');
    expect(paceZone(161)).toBe('fast');
    expect(paceZone(180)).toBe('fast');
    expect(paceZone(181)).toBe('very fast');
  });

  it('words per minute counts every word over the whole time, pauses included', () => {
    expect(analyseSpeech('one two three four five six', 3).wpm).toBe(120);
    const a = analyseSpeech(distinct(130), 60);
    expect(a.words).toBe(130);
    expect(a.wpm).toBe(130);
    expect(a.paceVerdict).toBe('good');
    expect(a.paceZone).toBe('comfortable');
    expect(analyseSpeech(distinct(100), 60).paceVerdict).toBe('too slow');
    expect(analyseSpeech(distinct(170), 60).paceVerdict).toBe('too fast');
  });

  it('does not judge pace when the duration is unknown or nonsense', () => {
    for (const seconds of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const a = analyseSpeech(distinct(30), seconds);
      expect(a.wpm).toBe(0);
      expect(a.seconds).toBe(0);
      expect(a.paceVerdict).toBe('good');
      expect(a.paceZone).toBe('comfortable');
    }
  });

  it('rounds the duration to one decimal', () => {
    expect(analyseSpeech('hello there', 12.345).seconds).toBe(12.3);
  });
});

describe('word counting', () => {
  it('keeps contractions, hyphenated words and dotted abbreviations whole', () => {
    expect(countSpokenWords("It's a well-known place, isn't it?")).toBe(6);
    expect(countSpokenWords('We met at 5 p.m. today')).toBe(6);
    expect(countSpokenWords('')).toBe(0);
    expect(countSpokenWords('  ...  ')).toBe(0);
  });

  it('analyseSpeech counts the same way', () => {
    expect(analyseSpeech("It's a well-known place, isn't it?", 0).words).toBe(6);
  });
});

describe('fillers', () => {
  it('folds every recogniser spelling of um and er', () => {
    const a = analyseSpeech("Um, I think, er, it's erm good. Uhh, yes. Hmm.", 0);
    expect(a.words).toBe(10);
    expect(fillerMap(a)).toEqual({ um: 1, er: 1, erm: 1, uh: 1, hmm: 1 });
    expect(a.fillers.every((f) => f.kind === 'sound')).toBe(true);
    expect(a.fillerCount).toBe(5);
    expect(a.fillerRate).toBe(50); // per 100 words
  });

  it('sorts fillers by count', () => {
    const a = analyseSpeech('um the um food er was um nice', 0);
    expect(a.fillers[0]).toEqual({ word: 'um', count: 3, kind: 'sound' });
    expect(a.fillers[1]).toEqual({ word: 'er', count: 1, kind: 'sound' });
  });

  it('"like" is a filler only when it is clearly parenthetical', () => {
    expect(analyseSpeech('I like football and I would like to play more.', 0).fillers).toEqual([]);
    expect(fillerMap(analyseSpeech('It was, like, amazing.', 0))).toEqual({ like: 1 });
    expect(fillerMap(analyseSpeech("Like, I don't know.", 0))).toEqual({ like: 1 });
    expect(fillerMap(analyseSpeech('it was um like really big', 0))).toEqual({ um: 1, like: 1 });
  });

  it('"you know" and "I mean" are fillers only where they carry no meaning', () => {
    expect(analyseSpeech('Do you know the way?', 0).fillers).toEqual([]);
    expect(analyseSpeech('You know what I mean?', 0).fillers).toEqual([]);
    expect(fillerMap(analyseSpeech('It was, you know, hard.', 0))).toEqual({ 'you know': 1 });
    expect(fillerMap(analyseSpeech('it was you know really hard', 0))).toEqual({ 'you know': 1 });
    expect(fillerMap(analyseSpeech('I mean, it was fine.', 0))).toEqual({ 'i mean': 1 });
  });

  it('"kind of" after a determiner is a real phrase', () => {
    expect(analyseSpeech('It is a kind of bird.', 0).fillers).toEqual([]);
    expect(fillerMap(analyseSpeech('I kind of liked it.', 0))).toEqual({ 'kind of': 1 });
  });

  it('marks phrase fillers as phrases', () => {
    const a = analyseSpeech('It was, you know, basically fine.', 0);
    expect(a.fillers.find((f) => f.word === 'you know')?.kind).toBe('phrase');
    expect(a.fillers.find((f) => f.word === 'basically')?.kind).toBe('phrase');
  });
});

describe('repetitions', () => {
  it('finds immediate repeats of one, two or three words', () => {
    const a = analyseSpeech('I I think it is it is good.', 0);
    expect(a.repeatedWords).toEqual([
      { word: 'i', count: 1 },
      { word: 'it is', count: 1 },
    ]);
    expect(a.repetitionCount).toBe(2);
    expect(analyseSpeech('we went to we went to the beach', 0).repeatedWords).toEqual([{ word: 'we went to', count: 1 }]);
  });

  it('ignores natural doubles, numbers and repeats across a full stop', () => {
    expect(analyseSpeech('It was very very good. I had had enough.', 0).repeatedWords).toEqual([]);
    expect(analyseSpeech('Room 2 2 is on the left.', 0).repeatedWords).toEqual([]);
    expect(analyseSpeech('It was good. Good food too.', 0).repeatedWords).toEqual([]);
  });

  it('does not count um um as a repetition (it is already a filler)', () => {
    const a = analyseSpeech('um um I went home', 0);
    expect(a.repeatedWords).toEqual([]);
    expect(fillerMap(a)).toEqual({ um: 2 });
  });
});

describe('longest fluent run', () => {
  it('is broken by fillers', () => {
    expect(analyseSpeech('I went to the shops, um, and I bought some bread and milk.', 0).longestWordRun).toBe(7);
  });

  it('is broken by a trailing-off pause', () => {
    expect(analyseSpeech('I went to the shops... and bought bread', 0).longestWordRun).toBe(5);
  });

  it('is broken by a stumble', () => {
    expect(analyseSpeech('my my favourite food is pasta', 0).longestWordRun).toBe(5);
  });

  it('is the whole answer when it flows', () => {
    expect(analyseSpeech('I grew up in a small town by the sea.', 0).longestWordRun).toBe(10);
  });
});

describe('lexical diversity (MATTR)', () => {
  it('handles empty and short input as plain type-token ratio', () => {
    expect(mattr([])).toBe(0);
    expect(mattr(['a', 'b', 'c'])).toBe(1);
    expect(mattr(['a', 'a', 'b', 'b'])).toBe(0.5);
  });

  it('averages the type-token ratio of every window', () => {
    expect(mattr(['a', 'a', 'b', 'b'], 2)).toBeCloseTo(2 / 3, 10); // windows: 1/2, 2/2, 1/2
    expect(mattr(cycle(2, 100))).toBeCloseTo(2 / 50, 10);
    expect(mattr(cycle(100, 100))).toBe(1);
  });

  it('does not punish longer answers the way a plain type-token ratio does', () => {
    const short = cycle(25, 100);
    const long = cycle(25, 1000);
    expect(new Set(short).size / short.length).toBe(0.25);
    expect(new Set(long).size / long.length).toBe(0.025);
    expect(mattr(short)).toBeCloseTo(0.5, 10);
    expect(mattr(long)).toBeCloseTo(0.5, 10);
  });

  it('analyseSpeech leaves um and er out of the vocabulary and rounds to two places', () => {
    const a = analyseSpeech('um the cat um sat on the mat', 0);
    expect(a.uniqueWords).toBe(5); // the, cat, sat, on, mat
    expect(a.lexicalDiversity).toBe(0.83); // 5 / 6
  });
});

describe('sentences', () => {
  it('counts sentences and their average length', () => {
    const a = analyseSpeech('I like it. It is big! Is it new?', 0);
    expect(a.sentenceCount).toBe(3);
    expect(a.avgSentenceLength).toBe(3);
    expect(a.punctuated).toBe(true);
  });

  it('flags recogniser output with no punctuation, so the UI can hide sentence stats', () => {
    const a = analyseSpeech('i like it it is big', 0);
    expect(a.punctuated).toBe(false);
    expect(a.sentenceCount).toBe(1);
  });

  it('a trailing-off ellipsis is not a full stop', () => {
    expect(analyseSpeech('Well... I suppose so.', 0).sentenceCount).toBe(1);
  });
});

describe('linkers', () => {
  const sample =
    'First of all, I think the city is great. For example, the parks are lovely. However, it is expensive because ' +
    'of the rent, so I might move. In my opinion, it depends.';

  it('groups linking phrases by function, longest phrase first', () => {
    const a = analyseSpeech(sample, 0);
    expect(linkersIn(a).sort()).toEqual(
      [
        'sequencing:first of all',
        'opinion:i think',
        'examples:for example',
        'contrasting:however',
        'reasons:because of',
        'reasons:so',
        'opinion:in my opinion',
        'hedging:it depends',
      ].sort(),
    );
    expect(a.linkerVariety).toBe(8);
  });

  it('always lists all seven groups, in display order, with suggestions', () => {
    const a = analyseSpeech('Hello.', 0);
    expect(a.linkers.map((g) => g.group)).toEqual([...LINKER_ORDER]);
    expect(LINKER_ORDER).toHaveLength(7);
    for (const g of a.linkers) {
      expect(g.used).toEqual([]);
      expect(g.label.length).toBeGreaterThan(0);
      expect(g.suggestions.length).toBeGreaterThan(0);
    }
  });

  it('counts repeated use of one linker', () => {
    const a = analyseSpeech('I went because I was bored. I stayed because it was fun.', 0);
    expect(a.linkers.find((g) => g.group === 'reasons')?.used).toEqual([{ phrase: 'because', count: 2 }]);
  });

  it('does not count "so" as a linker when it intensifies or stands for a clause', () => {
    expect(analyseSpeech('It was so good.', 0).linkerVariety).toBe(0);
    expect(analyseSpeech('There were so many people.', 0).linkerVariety).toBe(0);
    expect(linkersIn(analyseSpeech('I think so.', 0))).toEqual(['opinion:i think']);
    expect(linkersIn(analyseSpeech('I was tired so I went home.', 0))).toEqual(['reasons:so']);
    expect(linkersIn(analyseSpeech('So, what happened next?', 0))).toEqual(['reasons:so']);
  });

  it('does not count ordinals and time phrases as sequencing', () => {
    expect(analyseSpeech('It was the first time I flew.', 0).linkerVariety).toBe(0);
    expect(analyseSpeech('I will go next week.', 0).linkerVariety).toBe(0);
    expect(analyseSpeech('My second year was hard.', 0).linkerVariety).toBe(0);
    expect(linkersIn(analyseSpeech('First, we ate. Then we danced.', 0))).toEqual(['sequencing:first', 'sequencing:then']);
  });

  it('flags essay connectors that sound stiff in speech', () => {
    const a = analyseSpeech('Moreover, the food is good. Furthermore it is cheap.', 0);
    expect(a.formalLinkers).toEqual(['moreover', 'furthermore']);
    expect(a.tips.some((t) => t.includes('"moreover" sounds like an essay') && t.includes('"on top of that"'))).toBe(true);
  });

  it('every detectable phrase is lower case with straight apostrophes', () => {
    for (const group of LINKER_ORDER) {
      for (const phrase of LINKER_GROUPS[group].phrases) expect(phrase).toBe(phrase.toLowerCase().replace(/’/g, "'"));
    }
  });

  it('matches curly apostrophes from typed transcripts', () => {
    expect(linkersIn(analyseSpeech('That’s why I left.', 0))).toEqual(["reasons:that's why"]);
  });
});

describe('top words', () => {
  it('lists over-used content words, never function words', () => {
    const a = analyseSpeech('The park is great. The park has trees. I love the park because the park is quiet.', 0);
    expect(a.topWords).toEqual([{ word: 'park', count: 4 }]);
  });
});

describe('reliability', () => {
  it('needs twenty words and ten seconds to judge fairly', () => {
    expect(analyseSpeech(distinct(19), 30).reliable).toBe(false);
    expect(analyseSpeech(distinct(20), 5).reliable).toBe(false);
    expect(analyseSpeech(distinct(20), 10).reliable).toBe(true);
    expect(analyseSpeech(distinct(20), 0).reliable).toBe(true);
  });
});

describe('tips', () => {
  const samples: [string, number][] = [
    ['', 0],
    ['Yes.', 2],
    [distinct(50), 60],
    [distinct(200), 60],
    [distinct(130), 60],
    [`${'um '.repeat(8)}${distinct(30)}`, 30],
    ['Moreover, the food is good. Furthermore it is cheap.', 6],
    ['I I think it is it is good and and the the food was nice nice.', 8],
    ['First of all, I think the city is great. For example, the parks are lovely. However, it is expensive.', 9],
  ];

  it('always gives two to four friendly suggestions in house style', () => {
    for (const [text, seconds] of samples) {
      const { tips } = analyseSpeech(text, seconds);
      expect(tips.length).toBeGreaterThanOrEqual(2);
      expect(tips.length).toBeLessThanOrEqual(4);
      expect(new Set(tips).size).toBe(tips.length);
      for (const tip of tips) {
        expect(tip).not.toMatch(/—|\bjust\b|\bsimply\b/i);
        expect(tip).toMatch(/[.!]$/);
      }
    }
  });

  it('nothing heard: check the microphone', () => {
    const a = analyseSpeech('', 30);
    expect(a.words).toBe(0);
    expect(a.tips[0]).toMatch(/microphone/);
  });

  it('too slow: gives the number and the target band', () => {
    const a = analyseSpeech(distinct(50), 60);
    expect(a.tips[0]).toContain('50 words a minute');
    expect(a.tips[0]).toContain('110 to 160');
  });

  it('too fast: suggests slowing down', () => {
    expect(analyseSpeech(distinct(200), 60).tips.some((t) => t.includes('200 words a minute is quick'))).toBe(true);
  });

  it('a good pace earns praise', () => {
    expect(analyseSpeech(distinct(130), 60).tips.some((t) => t.startsWith('Lovely pace'))).toBe(true);
  });

  it('many ums: names the filler and how often it came up', () => {
    const a = analyseSpeech(`${'um '.repeat(8)}${distinct(30)}`, 30);
    expect(a.tips.some((t) => t.includes('You said "um" 8 times'))).toBe(true);
  });

  it('stumbles: quotes the repeated words', () => {
    const a = analyseSpeech('I I think it is it is good and the food was nice and cheap.', 8);
    expect(a.tips.some((t) => t.includes('"i i"') && t.includes('"it is it is"'))).toBe(true);
  });
});

describe('robustness', () => {
  it('never returns NaN or throws on odd input', () => {
    for (const input of [undefined, null, 42, '', '   ', '!!!', '…'] as unknown as string[]) {
      const a = analyseSpeech(input, Number.NaN);
      for (const value of [a.words, a.wpm, a.fillerRate, a.lexicalDiversity, a.avgSentenceLength, a.longestWordRun]) {
        expect(Number.isFinite(value)).toBe(true);
      }
      expect(a.tips.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('annotateTranscript', () => {
  it('splits a transcript into highlightable runs', () => {
    expect(annotateTranscript('Um, I I think so.')).toEqual([
      { text: 'Um', kind: 'filler' },
      { text: ', ', kind: 'text' },
      { text: 'I', kind: 'repeat' },
      { text: ' ', kind: 'text' },
      { text: 'I think', kind: 'linker', group: 'opinion' },
      { text: ' so.', kind: 'text' },
    ]);
  });

  it('gives back the transcript unchanged when joined', () => {
    const texts = [
      'First of all, I think the city is great. For example, the parks are lovely.',
      'It was, you know, hard... um, er, really hard!',
      'we went to the we went to the beach',
      "  leading and trailing spaces, plus “quotes” and it's fine  ",
      'Plain words only',
    ];
    for (const text of texts) expect(annotateTranscript(text).map((s) => s.text).join('')).toBe(text);
  });

  it('keeps multi-word fillers and stumbles in one piece', () => {
    const parts = annotateTranscript('It was, you know, hard and it was it was cold.');
    expect(parts).toContainEqual({ text: 'you know', kind: 'filler' });
    expect(parts).toContainEqual({ text: 'it was', kind: 'repeat' });
  });

  it('labels each linker with its group and keeps neighbouring linkers apart', () => {
    const parts = annotateTranscript('However for example it was cheap.');
    expect(parts.slice(0, 3)).toEqual([
      { text: 'However', kind: 'linker', group: 'contrasting' },
      { text: ' ', kind: 'text' },
      { text: 'for example', kind: 'linker', group: 'examples' },
    ]);
  });

  it('agrees with analyseSpeech on what is a filler', () => {
    const text = 'I like football. It was, like, amazing. Do you know it? It was, you know, great.';
    const fillers = annotateTranscript(text).filter((s) => s.kind === 'filler').map((s) => s.text.toLowerCase());
    expect(fillers).toEqual(['like', 'you know']);
    expect(analyseSpeech(text, 0).fillerCount).toBe(2);
  });

  it('a stumbled linker counts once, matching the one linker highlight', () => {
    const text = 'It was cheap but but the food was cold, and I think I think that was the problem.';
    const a = analyseSpeech(text, 0);
    const used = Object.fromEntries(a.linkers.flatMap((g) => g.used.map((u) => [u.phrase, u.count])));
    expect(used).toMatchObject({ but: 1, 'i think': 1 });
    expect(a.repeatedWords.map((r) => r.word).sort()).toEqual(['but', 'i think']);
    const highlighted = annotateTranscript(text).filter((s) => s.kind === 'linker').map((s) => s.text);
    expect(highlighted).toEqual(['but', 'I think']);
  });

  it('returns nothing for an empty transcript, and one plain run for plain speech', () => {
    expect(annotateTranscript('')).toEqual([]);
    expect(annotateTranscript(undefined as unknown as string)).toEqual([]);
    expect(annotateTranscript('The weather was lovely')).toEqual([{ text: 'The weather was lovely', kind: 'text' }]);
  });
});

describe('scoreTimings', () => {
  it('defaults to Part 2 and checks the one to two minute long turn', () => {
    expect(scoreTimings(100).part).toBe(2);
    expect(TIMING_TARGETS[2]).toMatchObject({ floor: 60, min: 90, max: 120 });
  });

  it('Part 2: too short, a bit short, on target, too long', () => {
    const short = scoreTimings(45);
    expect(short).toMatchObject({ verdict: 'too short', metMinimum: false, shortBy: 45, target: { min: 90, max: 120 } });
    expect(short.ratio).toBeCloseTo(0.375, 5);
    expect(short.message).toContain('0:45');
    expect(short.message).toContain('at least a minute');

    expect(scoreTimings(75)).toMatchObject({ verdict: 'a bit short', metMinimum: true, shortBy: 15 });
    expect(scoreTimings(60)).toMatchObject({ verdict: 'a bit short', metMinimum: true });
    expect(scoreTimings(100)).toMatchObject({ verdict: 'on target', shortBy: 0 });
    expect(scoreTimings(100).ratio).toBeCloseTo(100 / 120, 5);
    expect(scoreTimings(125).verdict).toBe('on target'); // the examiner stops you at about two minutes
    const long = scoreTimings(130);
    expect(long).toMatchObject({ verdict: 'too long', ratio: 1 });
    expect(long.message).toContain('2:10');
  });

  it('Part 2: nothing recorded', () => {
    for (const s of [0, -3, Number.NaN]) {
      const t = scoreTimings(s);
      expect(t).toMatchObject({ seconds: 0, verdict: 'too short', metMinimum: false, ratio: 0 });
      expect(t.message).toMatch(/Nothing recorded yet/);
    }
  });

  it('never throws on a part it does not know (from a route or old saved data): treats it as Part 2', () => {
    for (const part of [0, 4, Number.NaN, '2', undefined]) {
      const t = scoreTimings(100, part as unknown as 2);
      expect(t.part).toBe(2);
      expect(t.verdict).toBe('on target');
    }
  });

  it('Part 1 and Part 3 have their own targets', () => {
    expect(scoreTimings(3, 1).verdict).toBe('too short');
    expect(scoreTimings(8, 1)).toMatchObject({ verdict: 'a bit short', metMinimum: false });
    expect(scoreTimings(20, 1)).toMatchObject({ verdict: 'on target', metMinimum: true });
    expect(scoreTimings(40, 1).verdict).toBe('too long');
    expect(scoreTimings(10, 3).verdict).toBe('too short');
    expect(scoreTimings(45, 3).verdict).toBe('on target');
    expect(scoreTimings(80, 3).verdict).toBe('too long');
  });

  it('messages are friendly and in house style', () => {
    for (const part of [1, 2, 3] as const) {
      for (const s of [0, 4, 9, 20, 45, 70, 100, 200]) {
        const { message } = scoreTimings(s, part);
        expect(message).not.toMatch(/—|\bjust\b|\bsimply\b/i);
        expect(message.length).toBeGreaterThan(10);
      }
    }
  });
});

describe('analyseActivity', () => {
  const INTERVAL = 50;
  const voiced = (n: number) => Array<number>(n).fill(0.3);
  const quiet = (n: number) => Array<number>(n).fill(0.01);

  it('no samples, no interval or only room noise: no speech', () => {
    expect(analyseActivity([], INTERVAL).verdict).toBe('no speech');
    expect(analyseActivity(voiced(10), 0).verdict).toBe('no speech');
    expect(analyseActivity(Array<number>(100).fill(0.005), INTERVAL)).toMatchObject({ verdict: 'no speech', totalSeconds: 0 });
  });

  it('trims leading and trailing silence and counts a half-second pause', () => {
    const levels = [...quiet(10), ...voiced(20), ...quiet(10), ...voiced(20), ...quiet(10)];
    expect(analyseActivity(levels, INTERVAL)).toEqual({
      totalSeconds: 2.5,
      speakingSeconds: 2,
      phonationRatio: 0.8,
      pauses: 1,
      pausesPerMinute: 24,
      longPauses: 0,
      longestPause: 0.5,
      verdict: 'flowing',
    });
  });

  it('a gap under 250 ms is part of speech (a stop consonant), not a pause', () => {
    const a = analyseActivity([...voiced(20), ...quiet(3), ...voiced(20)], INTERVAL);
    expect(a.pauses).toBe(0);
    expect(a.phonationRatio).toBe(1);
  });

  it('counts pauses over a second as long, and judges hesitation by phonation ratio', () => {
    const hesitant = analyseActivity([...voiced(20), ...quiet(30), ...voiced(20)], INTERVAL);
    expect(hesitant).toMatchObject({ pauses: 1, longPauses: 1, longestPause: 1.5, totalSeconds: 3.5, verdict: 'hesitant' });
    const veryHesitant = analyseActivity([...voiced(10), ...quiet(30), ...voiced(10)], INTERVAL);
    expect(veryHesitant.phonationRatio).toBe(0.4);
    expect(veryHesitant.verdict).toBe('very hesitant');
  });

  it('a speaker who hardly pauses is still heard as speech, not as room noise', () => {
    const a = analyseActivity([...voiced(200), ...quiet(6), ...voiced(200)], INTERVAL);
    expect(a.verdict).toBe('flowing');
    expect(a.pauses).toBe(1);
    expect(a.speakingSeconds).toBe(20);
  });

  it('adapts to a noisy room', () => {
    const noisy = (n: number) => Array<number>(n).fill(0.12);
    const loud = (n: number) => Array<number>(n).fill(0.6);
    const a = analyseActivity([...loud(20), ...noisy(10), ...loud(20)], INTERVAL);
    expect(a.pauses).toBe(1);
  });
});
