import { describe, expect, it } from 'vitest';
import type { BandSample, WritingLetter, WritingTask1, WritingTask2 } from '@/content';
import { analyzeWriting } from '../analyze';
import { findPhraseRanges } from '../text';
import type { WritingAnalysis } from '../types';

/* ------------------------------------------------------------------ real content */

type Pack = { kind: string; items: unknown[] };
const files = import.meta.glob<{ default: Pack }>('../../../content/data/writing/*.json', { eager: true });
const packs = Object.values(files).map((m) => m.default);
const itemsOf = <T,>(kind: string) => packs.filter((p) => p.kind === kind).flatMap((p) => p.items as T[]);
const task1 = itemsOf<WritingTask1>('writing-task1');
const letters = itemsOf<WritingLetter>('writing-letter');
const task2 = itemsOf<WritingTask2>('writing-task2');
const samples = itemsOf<BandSample>('band-samples');
const sampleSet = (id: string) => samples.find((s) => s.id === id);

const warns = (a: WritingAnalysis) => a.checks.filter((c) => c.status === 'warn').map((c) => c.id);
const check = (a: WritingAnalysis, id: string) => a.checks.find((c) => c.id === id);

describe('real band samples', () => {
  it('has band samples to test against', () => {
    expect(samples.length).toBeGreaterThan(0);
  });

  it.each(samples.map((s) => [s.id, s] as const))('%s: the weakest answer gets at least as many suggestions as the strongest', (_id, set) => {
    const ordered = [...set.samples].sort((x, y) => x.band - y.band);
    const weak = analyzeWriting(ordered[0]?.text ?? '', set.task, { prompt: set.prompt });
    const strong = analyzeWriting(ordered[ordered.length - 1]?.text ?? '', set.task, { prompt: set.prompt });
    expect(weak.suggestions.length).toBeGreaterThanOrEqual(strong.suggestions.length);
    expect(warns(weak).length).toBeGreaterThanOrEqual(warns(strong).length);
    expect(strong.lexical.mattr).toBeGreaterThan(weak.lexical.mattr);
  });

  const languages = sampleSet('bs-01-1');
  describe.runIf(languages)('Task 2 essay, band 5.5 against band 8 (bs-01-1)', () => {
    const [b55, b65, b8] = languages?.samples ?? [];
    const prompt = languages?.prompt;
    const weak = analyzeWriting(b55?.text ?? '', 'task2', { prompt });
    const mid = analyzeWriting(b65?.text ?? '', 'task2', { prompt });
    const strong = analyzeWriting(b8?.text ?? '', 'task2', { prompt });

    it('measures both as full-length, paragraphed essays', () => {
      for (const a of [weak, strong]) {
        expect(a.words).toBeGreaterThanOrEqual(250);
        expect(a.length.status).toMatch(/good|near/);
        expect(a.paragraphHint.status).toBe('pass');
      }
    });

    it('flags the band 5.5 generic opening', () => {
      expect(weak.genericOpening).toBe('Nowadays');
      expect(weak.suggestions.map((s) => s.id)).toContain('opening');
    });

    it('sees mechanical, sentence-initial linking in the band 5.5 and 6.5 essays but not the band 8', () => {
      for (const a of [weak, mid]) {
        expect(a.linkers.stacking).toBe(true);
        expect(check(a, 'stacking')?.status).toBe('warn');
        expect(a.suggestions.map((s) => s.id)).toContain('stacking');
        expect(a.strengths).not.toContain('Varied, natural linking');
      }
      expect(mid.suggestions.find((s) => s.id === 'stacking')?.criterion).toBe('coherence');
      expect(strong.linkers.stacking).toBe(false);
      expect(strong.strengths).toContain('Varied, natural linking');
    });

    it('finds a clear, qualified position in the band 8 essay and nothing informal or memorised', () => {
      expect(strong.position?.intro[0]).toMatch(/I largely agree/i);
      expect(strong.conclusion?.found).toBe(true);
      expect(strong.cliches).toEqual([]);
      expect(strong.informal.filter((f) => f.hurts)).toEqual([]);
      expect(strong.wordForms).toEqual([]);
      expect(strong.linkers.initialShare).toBeLessThan(weak.linkers.initialShare);
      expect(warns(strong)).toEqual([]);
    });
  });

  const environment = sampleSet('bs-01-2');
  describe.runIf(environment)('Task 2 discussion, band 5.5 (bs-01-2)', () => {
    const weak = analyzeWriting(environment?.samples[0]?.text ?? '', 'task2', { prompt: environment?.prompt });

    it('spots memorised phrases, contractions and "a lot of"', () => {
      expect(weak.cliches.map((c) => c.phrase)).toEqual(expect.arrayContaining(['every coin has two sides', 'this essay will discuss']));
      const kinds = weak.informal.filter((f) => f.hurts).map((f) => f.kind);
      expect(kinds).toEqual(expect.arrayContaining(['contraction', 'vague']));
      expect(warns(weak)).toEqual(expect.arrayContaining(['cliches', 'register']));
    });

    it('notices that the view is only announced in the introduction, not stated', () => {
      expect(weak.position?.intro).toEqual([]);
      expect(weak.position?.found).toBe(true);
      expect(check(weak, 'position')?.status).toBe('info');
    });
  });

  const letter = sampleSet('bs-01-3');
  describe.runIf(letter)('formal complaint letter, band 5.5 against band 8 (bs-01-3)', () => {
    const weak = analyzeWriting(letter?.samples[0]?.text ?? '', 'letter');
    const strong = analyzeWriting(letter?.samples[2]?.text ?? '', 'letter');

    it('frames the letter and flags the clash between "Dear Sir or Madam" and "Best wishes"', () => {
      expect(weak.letter).toMatchObject({ greeting: 'Dear Sir or Madam', signOff: 'Best wishes', register: 'formal', match: 'warn', opensWithName: true });
      expect(weak.suggestions[0]?.id).toBe('match');
      expect(weak.suggestions[0]?.priority).toBe(1);
    });

    it('flags contractions, the exclamation mark and "furnitures" in a formal letter', () => {
      expect(weak.informal.find((f) => f.kind === 'contraction')).toMatchObject({ hurts: true });
      expect(weak.informal.find((f) => f.kind === 'exclamation')?.count).toBe(1);
      expect(weak.wordForms[0]).toMatchObject({ wrong: 'furnitures', right: 'furniture' });
    });

    it('passes the band 8 letter on layout, register and purpose', () => {
      expect(strong.letter).toMatchObject({ signOff: 'Yours faithfully', match: 'ok', purposeEarly: true, opensWithName: false });
      expect(warns(strong)).toEqual([]);
      expect(strong.strengths).toContain('Purpose clear and a well-matched sign-off');
    });
  });
});

describe('every model answer in the bank', () => {
  it('has model answers to test against', () => {
    expect(task1.length + letters.length + task2.length).toBeGreaterThan(0);
  });

  // Model answers are band 8 to 9: the checker must not tell their authors to fix anything.
  // ... nor put anything at the top of a learner's list ("Fix first").
  const urgent = (a: WritingAnalysis) => a.suggestions.filter((s) => s.priority === 1).map((s) => s.id);

  it.each(task1.map((t) => [t.id, t] as const))('Task 1 %s: overview found, no opinions, no warnings', (_id, t) => {
    const a = analyzeWriting(t.modelAnswer, 'task1', { prompt: t.prompt });
    expect(a.overview?.found).toBe(true);
    expect(a.firstPerson.count).toBe(0);
    expect(warns(a)).toEqual([]);
    expect(urgent(a)).toEqual([]);
    expect(findPhraseRanges(t.modelAnswer, t.highlights.map((h) => h.phrase))).toHaveLength(t.highlights.length);
  });

  it.each(letters.map((l) => [l.id, l] as const))('letter %s: greeting, sign-off, register and purpose fit, no warnings', (_id, l) => {
    const a = analyzeWriting(l.modelAnswer, 'letter', { tone: l.tone, prompt: `${l.situation}\n${l.task}\n${l.bullets.join('\n')}` });
    expect(a.letter?.greeting).toBeTruthy();
    expect(a.letter?.signOff).toBeTruthy();
    expect(a.letter?.match).toBe('ok');
    expect(a.letter?.purposeEarly).toBe(true);
    expect(warns(a)).toEqual([]);
    expect(urgent(a)).toEqual([]);
  });

  it.each(task2.map((t) => [t.id, t] as const))('Task 2 %s: full length, clear shape, no warnings', (_id, t) => {
    const a = analyzeWriting(t.modelAnswer, 'task2', { prompt: t.prompt, essayType: t.essayType });
    expect(a.words).toBeGreaterThanOrEqual(250);
    expect(a.cliches).toEqual([]);
    expect(a.misspellings).toEqual([]);
    expect(warns(a)).toEqual([]);
    expect(urgent(a)).toEqual([]);
    expect(findPhraseRanges(t.modelAnswer, t.highlights.map((h) => h.phrase))).toHaveLength(t.highlights.length);
  });
});

/* ------------------------------------------------------------------ synthetic texts */

const repeat = (sentence: string, n: number) => Array.from({ length: n }, () => sentence).join(' ');

describe('length', () => {
  it('handles empty and tiny answers with one clear suggestion', () => {
    const empty = analyzeWriting('', 'task2');
    expect(empty).toMatchObject({ words: 0, paragraphs: 0, sentences: 0, length: { status: 'empty', missing: 250 } });
    expect(empty.suggestions).toHaveLength(1);
    expect(empty.suggestions[0]?.id).toBe('length');
    const tiny = analyzeWriting('Technology is good for children because they learn fast.', 'task2');
    expect(tiny.length.status).toBe('tiny');
    expect(tiny.suggestions[0]?.detail).toMatch(/band 1/);
  });

  it('reports the words still needed against the official minimum', () => {
    const text = repeat('Cities are growing quickly and planners need clear rules for housing.', 15); // 165 words
    const essay = analyzeWriting(text, 'task2');
    expect(essay.words).toBe(165);
    expect(essay.length).toEqual({ status: 'short', missing: 85 });
    expect(check(essay, 'length')?.status).toBe('warn');
    const report = analyzeWriting(text, 'task1');
    expect(report.length.status).toBe('good');
  });

  it('copes with Windows line endings and non-string input', () => {
    expect(analyzeWriting('One para.\r\n\r\nTwo para.', 'task1').paragraphs).toBe(2);
    expect(analyzeWriting(undefined as unknown as string, 'task1').words).toBe(0);
  });
});

describe('Task 1 signals', () => {
  const intro = 'The bar chart compares the share of households with a car in three towns between 2000 and 2020.';
  const overview = 'Overall, car ownership rose in every town, and Ashby stayed well ahead of the other two throughout the period.';
  const detail = 'In 2000, 41% of households in Ashby owned a car, compared with 22% in Brill and 18% in Calder. By 2020 the figure for Ashby had climbed to 63%, whereas Brill reached 40% and Calder 35%.';
  const more = 'The gap between Brill and Calder narrowed from four points to five points, while Ashby remained the clear leader in every year shown.';

  it('finds the overview and its paragraph', () => {
    const a = analyzeWriting([intro, overview, detail, more].join('\n\n'), 'task1');
    expect(a.overview).toMatchObject({ found: true, paragraph: 1, phrase: 'Overall' });
    expect(a.style.figures).toBeGreaterThanOrEqual(6);
    expect(a.style.comparisons).toBeGreaterThan(0);
    expect(a.strengths).toContain('A clear overview signal');
  });

  it('accepts "As a whole," and "Broadly," as overview openers, but not "as a whole" mid-sentence', () => {
    for (const lead of ['As a whole', 'Broadly']) {
      const a = analyzeWriting([intro, `${lead}, car ownership rose in every town.`, detail, more].join('\n\n'), 'task1');
      expect(a.overview).toMatchObject({ found: true, paragraph: 1 });
    }
    const mid = analyzeWriting([intro, detail, `The town as a whole saw more cars. ${more}`].join('\n\n'), 'task1');
    expect(mid.overview?.found).toBe(false);
  });

  it('asks for an overview, flags opinions and turns a conclusion into an overview', () => {
    const a = analyzeWriting([intro, detail, more, 'In conclusion, I think cars are bad for my town and we should ban them.'].join('\n\n'), 'task1');
    expect(a.overview?.found).toBe(false);
    expect(a.overview?.concludes).toBe(true);
    expect(a.firstPerson.count).toBeGreaterThanOrEqual(3);
    expect(warns(a)).toEqual(expect.arrayContaining(['overview', 'first-person']));
    // A short report: length comes first, then the overview.
    expect(a.suggestions.map((s) => s.id).slice(0, 2)).toEqual(['length', 'overview']);
    expect(a.suggestions.map((s) => s.id)).toContain('first-person');
  });
});

describe('Task 2 signals', () => {
  const body =
    'Public transport is cheaper for the city to run than roads. For example, one bus can replace forty cars, which cuts both traffic and pollution in the centre. ' +
    'Investment in trains also helps people who cannot drive, such as teenagers and older residents, to reach work and services.';

  it('expects a position when the question asks for one', () => {
    const text = ['Many cities are spending more on roads than on buses and trains these days.', body, body, 'There are good points on both sides of this issue.'].join('\n\n');
    const a = analyzeWriting(text, 'task2', { prompt: 'Some people think cities should spend more on public transport. To what extent do you agree or disagree?' });
    expect(a.position).toMatchObject({ found: false, required: true });
    expect(check(a, 'position')?.status).toBe('warn');
    expect(a.suggestions.find((s) => s.id === 'position')?.priority).toBe(1);
  });

  it('does not insist on an opinion for a problem-solution question', () => {
    const text = ['Traffic in large cities has become a serious problem.', body, body, 'In conclusion, better buses and trains would ease the problem.'].join('\n\n');
    const a = analyzeWriting(text, 'task2', { essayType: 'problem-solution' });
    expect(a.position?.required).toBe(false);
    expect(check(a, 'position')?.status).toBe('info');
    expect(a.conclusion).toEqual({ found: true, phrase: 'In conclusion' });
  });

  it('spots linker overuse and sentence-initial stacking', () => {
    const text = [
      'However, cars are popular. However, they are expensive. Moreover, they pollute. Furthermore, they are noisy. However, people like them. Therefore, cities must act.',
      'In addition, buses help. Moreover, trains help.',
    ].join('\n\n');
    const a = analyzeWriting(text, 'task2');
    expect(a.linkers.overused[0]).toEqual({ phrase: 'however', count: 3 });
    expect(a.linkers.initialShare).toBe(1);
    expect(a.linkers.initialRun).toBe(6);
    expect(a.linkers.stacking).toBe(true);
    expect(a.linkers.byFunction.map((g) => g.fn)).toEqual(['addition', 'contrast', 'cause']);
  });

  it('treats ", so" and ", yet" as clause joiners: overuse starts at four, not three', () => {
    const so = 'Prices rose, so people bought less. Wages fell, so families struggled. Rents doubled, so many moved away. Shops closed.';
    expect(analyzeWriting(so, 'task2').linkers.overused).toEqual([]);
    const four = `${so.replace('Shops closed.', 'Shops closed, so streets emptied.')}`;
    expect(analyzeWriting(four, 'task2').linkers.overused).toEqual([{ phrase: 'so', count: 4 }]);
    const however = 'However, prices rose. Wages, however, fell. However, rents doubled.';
    expect(analyzeWriting(however, 'task2').linkers.overused).toEqual([{ phrase: 'however', count: 3 }]);
  });

  it('counts each stock phrase once, longest first', () => {
    const a = analyzeWriting("In today's modern world, this is a hotly debated topic. Every coin has two sides.", 'task2');
    expect(a.cliches.map((c) => c.phrase).sort()).toEqual(['a hotly debated topic', 'every coin has two sides', "in today's modern world"]);
  });

  it('finds informal language, misspellings and uncountable plurals', () => {
    const a = analyzeWriting("Kids don't need alot of informations from the goverment, they're gonna learn stuff anyway! Isn't that true?", 'task2');
    const labels = a.informal.map((f) => f.kind);
    expect(labels).toEqual(expect.arrayContaining(['contraction', 'slang', 'exclamation', 'question']));
    expect(a.informal.find((f) => f.kind === 'contraction')?.examples).toEqual(["don't", "they're", "Isn't"]);
    expect(a.misspellings.map((m) => m.right).sort()).toEqual(['a lot', 'government']);
    expect(a.wordForms).toEqual([{ wrong: 'informations', right: 'information', count: 1 }]);
  });

  it('does not judge the register of quoted speech', () => {
    const quoted = "A child who hears 'Well done!' after a hard task learns that effort counts. Praise such as \"You didn't give up\" works best. The question 'Why bother?' rarely arises.";
    expect(analyzeWriting(quoted, 'task2').informal).toEqual([]);
    const own = analyzeWriting("Praise works! Kids don't need more. Why bother?", 'task2').informal.map((f) => f.kind);
    expect(own).toEqual(expect.arrayContaining(['exclamation', 'contraction', 'slang', 'question']));
  });

  it('spots words copied from the question', () => {
    const prompt = 'Some people believe that governments should spend more money on public transport rather than on building new roads.';
    const copied = analyzeWriting(`${prompt} I agree with this view because buses carry far more people than cars do, and trains are quicker for long journeys into the centre of a large city.`, 'task2', { prompt });
    expect(copied.copied?.words).toBeGreaterThanOrEqual(16);
    expect(check(copied, 'copied')?.status).toBe('warn');
    const own = analyzeWriting('Spending on buses and trains, rather than motorways, is the wiser choice for a crowded city.', 'task2', { prompt });
    expect(own.copied?.words).toBe(0);
  });

  it('lists very long sentences and repeated openers', () => {
    const long = `This policy ${repeat('and the next one', 10)} matters.`;
    const a = analyzeWriting([long, 'This is short. This is shorter. This is fine. Cities grow.'].join('\n\n'), 'task2');
    expect(a.longSentences).toHaveLength(1);
    expect(a.longSentences[0]?.words).toBeGreaterThan(35);
    expect(a.longSentences[0]?.preview.endsWith('…')).toBe(true);
    expect(a.repeatedOpeners[0]).toEqual({ phrase: 'This', count: 4 });
    expect(check(a, 'long-sentences')?.status).toBe('info');
  });

  it('warns only about likely run-ons, over 50 words', () => {
    const runOn = `This policy ${repeat('and the next one', 14)} matters.`;
    const a = analyzeWriting([runOn, 'This is short. Cities grow. Parks help. Buses run.'].join('\n\n'), 'task2');
    expect(a.longSentences[0]?.words).toBeGreaterThan(50);
    expect(check(a, 'long-sentences')?.status).toBe('warn');
    expect(a.suggestions.find((x) => x.id === 'long-sentences')?.priority).toBe(2);
  });
});

describe('letters', () => {
  it('accepts contractions in a friendly letter and checks the purpose line', () => {
    const text = "Hi Sam,\n\nI'm writing to invite you to my birthday party next Saturday. It's at my flat and there'll be music.\n\nCould you bring some snacks?\n\nBest wishes,\nLeila";
    const a = analyzeWriting(text, 'letter');
    expect(a.letter).toMatchObject({ greeting: 'Hi Sam', signOff: 'Best wishes', register: 'informal', match: 'ok', purposeEarly: true });
    expect(a.informal.find((f) => f.kind === 'contraction')?.hurts).toBe(false);
    expect(a.informal.some((f) => f.kind === 'question')).toBe(false);
  });

  it('recognises polite purpose openings without "I am writing"', () => {
    for (const opening of [
      'I hope you will not mind my writing with a small request about the parcel.',
      'I am very sorry to tell you that I cannot come on Friday.',
      'I start next week, so I thought I would send you a few details now.',
    ]) {
      const a = analyzeWriting(`Dear Mrs Hale,\n\n${opening}\n\nThe rest of the letter follows here.\n\nYours sincerely,\nRavi Shah`, 'letter');
      expect(a.letter?.purposeEarly, opening).toBe(true);
    }
  });

  it('warns about a stiff ending to a friend and an over-friendly one to a company', () => {
    expect(analyzeWriting('Dear Tom,\n\nThanks for the book.\n\nYours faithfully,\nAnna', 'letter').letter?.match).toBe('warn');
    expect(analyzeWriting('Dear Sir or Madam,\n\nI am writing to complain.\n\nLove,\nAnna', 'letter').letter?.match).toBe('warn');
    expect(analyzeWriting('Dear Ms Patel,\n\nI am writing to ask about the course.\n\nKind regards,\nAnna Lee', 'letter').letter).toMatchObject({ register: 'semi-formal', match: 'ok' });
  });

  it('expects "Yours sincerely" in a formal letter to a named reader', () => {
    const named = (signOff: string) => analyzeWriting(`Dear Dr Banerjee,\n\nI regret to inform you that I cannot attend the exam.\n\n${signOff},\nAnna Lee`, 'letter', { tone: 'formal' }).letter;
    expect(named('Yours sincerely')).toMatchObject({ register: 'formal', match: 'ok', matchNote: null, purposeEarly: true });
    expect(named('Yours faithfully')).toMatchObject({ match: 'info' });
    const casual = named('Cheers');
    expect(casual?.match).toBe('warn');
    expect(casual?.matchNote).toMatch(/"Dear Dr Banerjee".*"Yours sincerely"/);
    // An unnamed reader still needs "Yours faithfully", and the note quotes the real greeting.
    const unnamed = analyzeWriting('Dear Manager,\n\nI am writing to complain.\n\nBest wishes,\nAnna', 'letter').letter;
    expect(unnamed?.matchNote).toMatch(/"Dear Manager".*"Yours faithfully"/);
  });

  it('finds the purpose of a formal letter in its natural forms', () => {
    for (const opening of ['I would very much like to apply for the post.', 'I regret to inform you that the order is late.', 'I wish to complain about the noise.']) {
      expect(analyzeWriting(`Dear Sir or Madam,\n\n${opening} More details follow here.\n\nYours faithfully,\nAnna`, 'letter').letter?.purposeEarly).toBe(true);
    }
    expect(analyzeWriting('Dear Sir or Madam,\n\nThe weather was lovely. The town is busy.\n\nYours faithfully,\nAnna', 'letter').letter?.purposeEarly).toBe(false);
  });

  it('accepts a friendly opener before the purpose of an informal letter, and only polishes when it is missing', () => {
    const friendly = analyzeWriting("Dear Sara,\n\nHow are you? I hope you are all well. It has been a busy month here. Congratulations on the new job!\n\nBest wishes,\nLeila", 'letter');
    expect(friendly.letter?.purposeEarly).toBe(true);
    const vague = analyzeWriting("Dear Sara,\n\nHow are you? I hope you are all well. It has been a busy month here. The weather is warm.\n\nThe park is green and the river is high after the rain this week, which is lovely for walks with the dog.\n\nBest wishes,\nLeila", 'letter');
    expect(vague.letter?.purposeEarly).toBe(false);
    expect(vague.suggestions.find((s) => s.id === 'purpose')).toMatchObject({ priority: 3, title: 'Make your reason for writing clear early' });
  });

  it('lets the expected tone override the greeting', () => {
    const a = analyzeWriting("Dear Tom,\n\nI'm writing to say sorry.\n\nBest wishes,\nAnna", 'letter', { tone: 'formal' });
    expect(a.letter?.register).toBe('formal');
    expect(a.informal.find((f) => f.kind === 'contraction')?.hurts).toBe(true);
  });
});

describe('output contract', () => {
  const text = sampleSet('bs-01-2')?.samples[0]?.text ?? repeat('People often say that cities are crowded and noisy places to live in today.', 20);

  it('is deterministic and pure', () => {
    expect(analyzeWriting(text, 'task2')).toEqual(analyzeWriting(text, 'task2'));
  });

  it('gives at most six suggestions, each tied to a criterion, most urgent first', () => {
    for (const task of ['task1', 'task2', 'letter'] as const) {
      const a = analyzeWriting(text, task);
      expect(a.suggestions.length).toBeLessThanOrEqual(6);
      for (const s of a.suggestions) {
        expect(['task', 'coherence', 'lexical', 'grammar']).toContain(s.criterion);
        expect([1, 2, 3]).toContain(s.priority);
        expect(s.title.length).toBeGreaterThan(5);
        expect(s.detail).not.toMatch(/—|\bsimply\b|\bjust\b/i);
      }
      const priorities = a.suggestions.map((s) => s.priority);
      expect(priorities).toEqual([...priorities].sort((x, y) => x - y));
      expect(new Set(a.checks.map((c) => c.id)).size).toBe(a.checks.length);
      expect(a.strengths.length).toBeLessThanOrEqual(4);
    }
  });

  it('never claims a band', () => {
    const a = analyzeWriting(text, 'task2');
    expect(JSON.stringify(a)).not.toMatch(/"band"/);
  });
});
