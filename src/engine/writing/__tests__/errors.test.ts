import { describe, expect, it } from 'vitest';
import type { BandSample, WritingLetter, WritingTask1, WritingTask2 } from '@/content';
import { analyzeWriting } from '../analyze';
import { findLanguageErrors, groupErrorsBySentence, LANGUAGE_RULES, pluralise, sentenceSpans, type LanguageError } from '../errors';

const ids = (text: string, opts?: Parameters<typeof findLanguageErrors>[1]) => findLanguageErrors(text, opts).map((e) => e.id);
const only = (text: string, opts?: Parameters<typeof findLanguageErrors>[1]) => findLanguageErrors(text, { wordForms: true, ...opts });

/* ------------------------------------------------------------------ one hit and one near miss per rule */

/** [rule id, a sentence it must flag (with the fixed words), a close sentence it must leave alone]. */
const CASES: readonly (readonly [id: string, hit: string, fixed: string, nearMiss: string])[] = [
  ['discuss-about', 'We discussed about the plan.', 'discussed', 'We had a discussion about the plan.'],
  ['explain-describe-about', 'Please describe about your town.', 'describe', 'Please tell me about your town.'],
  ['mention-about', 'He mentioned about the cost.', 'mentioned', 'There was no mention about the cost.'],
  ['emphasise-on', 'The report emphasises on safety.', 'emphasises', 'The report puts emphasis on safety.'],
  ['comprise-of', 'The course comprises of six modules.', 'comprises', 'The course is comprised of six modules.'],
  ['is-consisted-of', 'The team is consisted of five people.', 'consists of', 'The team consisted of five people.'],
  ['is-consisting-of', 'The test is consisting of four parts.', 'consists of', 'The test consists of four parts.'],
  ['cope-up', 'Students cope up with stress.', 'cope with', 'Students cope with stress.'],
  ['return-back', 'I returned back to my village.', 'returned', 'I went back to my village.'],
  ['interested-about', 'I am interested about history.', 'in', 'I became interested about three years ago.'],
  ['depend-of', 'It all depends of the weather.', 'on', 'It all depends on the weather.'],
  ['responsible-of', 'Parents are responsible of their children.', 'for', 'Parents are responsible for their children.'],
  ['good-in-subject', 'She is good in maths.', 'at', 'She is good at maths.'],
  ['listen-music', 'I listen music every day.', 'listen to', 'I listen to music every day.'],
  ['arrive-to', 'We arrived to the airport late.', 'at', 'We arrived at the airport late.'],
  ['go-to-home', 'After class I go to home and rest.', 'home', 'After class I go to home-made food stalls.'],
  ['to-abroad', 'Many students go to abroad.', 'abroad', 'Many students go abroad.'],
  ['go-to-shopping', 'On Sundays we go to shopping with friends.', 'shopping', 'On Sundays we go to shopping centres.'],
  ['enter-into-place', 'He entered into the room quietly.', '', 'He entered into an agreement.'],
  ['lack-of-verb', 'Many schools lack of equipment.', '', 'There is a lack of equipment.'],
  ['request-for', 'I request for a refund.', '', 'I made a request for a refund.'],
  ['despite-of', 'Despite of the rain, we went out.', 'Despite', 'Despite the rain, we went out.'],
  ['in-spite-the', 'In spite the rain, we went out.', 'In spite of', 'In spite of the rain, we went out.'],
  ['inspite', 'Inspite of the rain, we went out.', 'In spite', 'In spite of the rain, we went out.'],
  ['despite-clause', 'Despite it is expensive, people buy it.', 'Although', 'Despite it being expensive, people buy it.'],
  ['because-of-clause', 'I stayed home because of it was raining.', 'because', 'I stayed home because of the rain.'],
  ['can-able-to', 'We can be able to solve this.', 'can', 'We will be able to solve this.'],
  ['modal-to', 'People must to recycle more.', 'must', 'People ought to recycle more.'],
  ['modal-past-form', 'She can goes there alone.', 'go', 'She can go there alone.'],
  ['did-not-past', 'I did not went to school.', 'go', 'I did not go to school.'],
  ['to-past-form', 'I wanted to went home.', 'go', 'I wanted to go home.'],
  ['have-past-simple', 'I have went there twice.', 'gone', 'The best meal I have ever had came from there.'],
  ['regularised-past', 'Prices rised sharply in 2010.', 'rose', 'Prices rose sharply in 2010.'],
  ['look-forward-to-verb', 'I look forward to hear from you.', 'hearing', 'I look forward to hearing from you.'],
  ['used-to-ing', 'I used to going there as a child.', 'go', 'I am used to going there.'],
  ['be-used-to-base', 'I am used to wake up early.', 'waking', 'I used to wake up early.'],
  ['verb-to-ing', 'I enjoy to read novels.', 'enjoy reading', 'Visitors are recommended to book early.'],
  ['in-order-to-ing', 'I work hard in order to saving money.', 'save', 'I work hard in order to save money.'],
  ['make-let-to', 'My parents let me to go out.', '', 'I was made to wait outside.'],
  ['suggest-someone-to', 'The doctor suggested me to stay in bed.', 'suggested that I stay', 'The doctor suggested that I stay in bed.'],
  ['prevent-to', 'Fines prevent drivers to drive fast.', 'from driving', 'Fines prevent drivers from driving fast.'],
  ['explain-me', 'Can you explain me the rules?', 'explain to me', 'Can you explain the rules to me?'],
  ['say-me', 'My friend said me the news.', 'told me', 'My friend told me the news.'],
  ['very-much-position', 'I like very much reading.', 'really like', 'I like reading very much.'],
  ['very-like', 'I very like this city.', 'really like', 'I really like this city.'],
  ['people-verb-s', 'Nowadays people thinks differently.', 'think', 'Meeting new people is fun.'],
  ['plural-who-verb-s', 'Students who has a job learn more.', 'have', 'A student who has a job learns more.'],
  ['everyone-plural-verb', 'Everyone want to be happy.', 'wants', 'Everyone wants to be happy.'],
  ['he-base-verb', 'He live in London.', 'lives', 'I suggest that he live nearby.'],
  ['he-dont', "She don't like coffee.", "doesn't", "Let her don't worry."],
  ['people-is-plural', 'Many peoples came to the festival.', 'people', 'Many peoples of Asia share this festival.'],
  ['childs', 'Many childs play outside.', 'children', 'Many children play outside.'],
  ['there-is-plural', 'There is many reasons for this.', 'There are', 'There was three hours left before dark.'],
  ['there-have', 'There have many parks in my city.', 'There are', 'There have been many changes.'],
  ['number-of-plural-verb', 'The number of cars are rising.', 'is', 'A number of cars are parked outside.'],
  ['each-of-plural-verb', 'Each of the rooms have a balcony.', 'has', 'All of the rooms have a balcony.'],
  ['one-of-the-singular', 'It is one of the best thing in life.', 'things', 'It is one of the family.'],
  ['quantifier-singular', 'There are many problem in cities.', 'problems', 'We visited many problem areas.'],
  ['each-every-plural', 'Every students need help.', 'student', 'All students need help.'],
  ['this-people', 'This people are kind.', 'These', 'This person is kind.'],
  ['most-of-people', 'Most of people agree with this.', 'Most', 'Most of the people I asked agree.'],
  ['the-most-of', 'The most of people agree with this.', 'Most', 'They make the most of their time.'],
  ['majority-no-article', 'Majority of people prefer cars.', 'The majority', 'The vast majority of people prefer cars.'],
  ['much-plural', 'There are much people here.', 'many', 'There are as much as ten tonnes here.'],
  ['many-uncountable', 'They spend many money on food.', 'much', 'They spend much money on food.'],
  ['less-plural', 'There are less cars today.', 'fewer', 'There is less traffic today.'],
  ['a-lots-of', 'We had a lots of fun.', 'a lot of', 'We had a lot of fun.'],
  ['article-uncountable', 'He gave me an advice about it.', 'some', 'He gave me some advice about it.'],
  ['make-a-research', 'Scientists made a research on sleep.', 'do research', 'Scientists did research on sleep.'],
  ['researches-noun', 'Recent researches show this.', 'research', 'Recent research shows this.'],
  ['uncountable-plural', 'We need more informations.', 'information', 'We need more information.'],
  ['number-adjective-plural', 'I took a three-months course.', 'month', 'I took a three-month course.'],
  ['number-hundreds', 'About five millions of people live there.', 'million', 'Millions of people live there.'],
  ['my-all', 'I spend my all money on books.', 'all my', 'I spend all my money on books.'],
  ['article-a-an', 'She studies at an university.', 'a', 'She studies at a university.'],
  ['article-an-hour', 'It takes a hour to get there.', 'an', 'It takes an hour to get there.'],
  ['country-the', 'I studied in UK for a year.', 'the UK', 'I studied in the UK for a year.'],
  ['decade-the', 'Life was simpler in 1990s.', 'the 1990s', 'Life was simpler in the 1990s.'],
  ['double-comparative', 'Life is more easier than before.', 'easier', 'Life is much easier than before.'],
  ['double-superlative', 'It is the most biggest city.', 'the biggest', 'It is the biggest city.'],
  ['the-more-the-more', 'The more you practise, more you improve.', 'the more', 'The more you practise, the more you improve.'],
  ['enough-position', 'He is not enough old to drive.', 'old enough', 'He has enough money to drive.'],
  ['very-absolute', 'The view was very amazing.', 'absolutely amazing', 'The view was very good.'],
  ['ing-ed-adjective', 'I am very interesting in art.', 'interested', 'Art is very interesting in my opinion.'],
  ['i-am-agree', 'I am agree with this view.', 'I agree', 'I agree with this view.'],
  ['i-am-verb', 'I am live in a small town.', 'I live', 'I am living in a small town.'],
  ['i-born', 'I born in Cairo.', 'I was born', 'I was born in Cairo.'],
  ['am-having-family', 'I am having two brothers.', 'I have', 'I am having two friends over.'],
  ['it-depend', 'It depend on the weather.', 'depends', 'It does depend on the weather.'],
  ['since-duration', 'I have lived here since five years.', 'for', 'I have lived here since five years ago.'],
  ['between-to', 'Between 2005 to 2015 sales grew.', 'and', 'From 2005 to 2015 sales grew.'],
  ['although-but', 'Although it was late, but we continued.', '', 'Although it was late, we continued.'],
  ['because-so', 'Because it was raining, so we stayed in.', '', 'Because it was raining, we stayed in.'],
  ['neither-or', 'Neither the bus or the train is cheap.', 'nor', 'Either the bus or the train is cheap.'],
  ['both-as-well-as', 'Both students as well as teachers agree.', 'and', 'Both agree, as well as the parents.'],
  ['not-only-inversion', 'Not only cycling is cheap, but it is also healthy.', 'Not only is cycling', 'Not only is cycling cheap, but it is also healthy.'],
  ['such-as-start', 'Such as, cars and buses pollute the air.', 'For example', 'Vehicles such as cars and buses pollute the air.'],
  ['beside-linker', 'Beside, it is expensive.', 'Besides', 'Beside the river, it is quiet.'],
  ['double-negative', "I don't have nothing to do.", 'anything', "I don't have anything to do."],
  ['in-my-opinion-i-think', 'In my opinion, I think it is good.', 'I think', 'In my opinion, it is good.'],
  ['according-to-me', 'According to me, it is good.', 'In my opinion', 'According to the report, it is good.'],
  ['as-per-me', 'As per me, it is good.', 'In my opinion', 'As per the rules, it is good.'],
  ['in-my-point-of-view', 'In my point of view, it is good.', 'From my point of view', 'From my point of view, it is good.'],
  ['in-the-other-hand', 'In the other hand, it is costly.', 'On the other hand', 'On the other hand, it is costly.'],
  ['for-example-like', 'Some sports, for example like football, are popular.', '', 'Some sports, like football, are popular.'],
  ['firstly-of-all', 'Firstly of all, cars are costly.', 'First of all', 'First of all, cars are costly.'],
  ['till-now', 'Till now I have not decided.', 'So far', 'Until now I have not decided.'],
  ['do-a-mistake', 'Students often do mistakes in tests.', 'make mistakes', 'Students often make mistakes in tests.'],
  ['make-homework', 'I made my homework yesterday.', 'did my homework', 'Schools make homework compulsory.'],
  ['make-a-photo', 'We made some photos at the beach.', 'took some photos', 'We made some photo albums.'],
  ['do-a-party', 'We did a party for her birthday.', 'had a party', 'We had a party for her birthday.'],
  ['say-a-lie', 'Children should not say lies to parents.', 'tell lies', 'Children should not say that lies are fine.'],
  ['do-a-crime', 'Some teenagers do crimes because they are bored.', 'commit crimes', 'Poverty can make crime more likely.'],
  ['open-the-light', 'Please open the light when you come in.', 'turn on the light', 'Please open the window when you come in.'],
  ['thanks-god', 'Thanks god it stopped raining.', 'Thank God', 'Thank God it stopped raining.'],
  ['irregardless', 'Irregardless of cost, we went.', 'Regardless', 'Regardless of cost, we went.'],
  ['nature-generic', 'We must protect the nature.', 'nature', 'We must protect the nature of the reserve.'],
  ['society-generic', 'This is good for the society.', 'society', 'This is good for the society we live in.'],
  ['the-abstract-start', 'The education is important for children.', 'Education', 'The education system is important for children.'],
  ['now-a-days', 'Now a days people travel more.', 'Nowadays', 'Nowadays people travel more.'],
  ['could-of', 'I could of been there.', 'have', 'I could have been there.'],
  ['than-then', 'Cars are faster then the bus.', 'than', 'Cars came first, then the bus.'],
  ['their-is', 'Their is a park near my house.', 'There', 'Their park is near my house.'],
  ['there-own', 'People should have there own room.', 'their', 'People should have their own room.'],
  ['its-own', "The city has it's own airport.", 'its', 'The city has its own airport.'],
  ['advice-verb', 'I advice you to wait.', 'advise', 'I need advice about waiting.'],
  ['affect-noun', 'It has a big affect on health.', 'effect', 'It can affect health.'],
  ['everyday-adverb', 'I go to the gym everyday.', 'every day', 'Gyms are part of everyday life.'],
  ['lowercase-i', 'Yesterday i went to the park.', 'I', 'Part i covers the basics.'],
  ['sentence-capital', 'I went home. then I slept.', 'T', 'It costs 5 U.S. dollars.'],
];

describe('every rule has a hit and a near miss', () => {
  it('covers each rule in LANGUAGE_RULES', () => {
    const covered = new Set(CASES.map(([id]) => id));
    expect(LANGUAGE_RULES.filter((r) => !covered.has(r.id)).map((r) => r.id)).toEqual([]);
    expect(LANGUAGE_RULES.length).toBeGreaterThanOrEqual(60);
  });

  it('has unique rule ids', () => {
    expect(new Set(LANGUAGE_RULES.map((r) => r.id)).size).toBe(LANGUAGE_RULES.length);
  });

  it.each(CASES.map((c) => [c[0], c] as const))('%s', (_id, [id, hit, fixed, nearMiss]) => {
    const found = only(hit).filter((e) => e.id === id);
    expect(found.length, `"${hit}" should be flagged by ${id}`).toBeGreaterThan(0);
    expect(found[0]?.fix).toBe(fixed);
    expect(only(nearMiss).map((e) => e.id), `"${nearMiss}" should not be flagged by ${id}`).not.toContain(id);
  });
});

/* ------------------------------------------------------------------ result shape */

describe('findLanguageErrors', () => {
  it('returns nothing for empty or odd input', () => {
    expect(findLanguageErrors('')).toEqual([]);
    expect(findLanguageErrors('   \n ')).toEqual([]);
    expect(findLanguageErrors(undefined as unknown as string)).toEqual([]);
  });

  it('gives offsets into the text as written, with the sentence around the slip', () => {
    const text = 'I like my town.\n\nWe discussed about the plan. It was fun.';
    const [e] = findLanguageErrors(text);
    expect(e).toMatchObject({ id: 'discuss-about', found: 'discussed about', fix: 'discussed', criterion: 'grammar' });
    expect(text.slice(e?.start, e?.end)).toBe('discussed about');
    expect(e?.sentence.text).toBe('We discussed about the plan.');
    expect(text.slice(e?.sentence.start, e?.sentence.end)).toBe(e?.sentence.text);
    expect(e?.sentence).toMatchObject({ clippedStart: false, clippedEnd: false });
  });

  it('keeps the earlier, longer hit when two overlap', () => {
    const errors = findLanguageErrors('Most of people thinks so.');
    for (let i = 1; i < errors.length; i += 1) expect(errors[i]?.start).toBeGreaterThanOrEqual(errors[i - 1]?.end ?? 0);
  });

  it('capitalises a fix only at the start of a sentence', () => {
    expect(only('Despite of the cost, we went.')[0]?.fix).toBe('Despite');
    expect(only('We went despite of the cost.')[0]?.fix).toBe('despite');
  });

  it('ignores quoted words', () => {
    expect(ids('Never write "people is" in an essay.')).toEqual([]);
    expect(ids("Avoid 'discuss about': say 'discuss'.")).toEqual([]);
  });

  it('leaves uncountable plurals to the analyser unless asked', () => {
    expect(ids('We need more informations.')).toEqual([]);
    expect(ids('We need more informations.', { wordForms: true })).toEqual(['uncountable-plural']);
  });

  it('skips spelling, capitals and register rules for a spoken transcript', () => {
    const text = 'now a days i think their is less stress. till now it was fine';
    expect(ids(text)).toEqual(expect.arrayContaining(['now-a-days', 'their-is', 'till-now']));
    const spoken = findLanguageErrors(text, { spoken: true });
    expect(spoken.filter((e) => LANGUAGE_RULES.find((r) => r.id === e.id)?.written)).toEqual([]);
    expect(spoken.map((e) => e.id)).not.toContain('till-now');
    // Grammar still counts when spoken.
    expect(ids('so people thinks it is good', { spoken: true })).toEqual(['people-verb-s']);
  });

  it('skips formal-register rules in an informal letter', () => {
    expect(ids('Till now I have not decided.', { informal: true })).toEqual([]);
  });

  it('shows a window of words around a slip in a long unpunctuated transcript', () => {
    const filler = 'and then we went to the market and we bought some fruit and vegetables for the family';
    const text = `${filler} ${filler} and my friends discussed about the prices ${filler} ${filler}`;
    const [e] = findLanguageErrors(text, { spoken: true });
    expect(e?.id).toBe('discuss-about');
    expect(e?.sentence).toMatchObject({ clippedStart: true, clippedEnd: true });
    expect(e?.sentence.text).toContain('discussed about');
    expect(e?.sentence.text.split(/\s+/).length).toBeLessThan(30);
  });

  it('writes reasons in plain, kind British English with no long dashes', () => {
    const reasons = CASES.flatMap(([, hit]) => only(hit).map((e) => e.reason));
    for (const r of reasons) {
      expect(r).not.toMatch(/[—–]/);
      expect(r).not.toMatch(/\b(?:color|favor|organiz|realiz|recogniz|analyz|center|practic(?:e|ing)\b(?= to))/i);
      expect(r).not.toMatch(/\b(?:wrong!|stupid|bad english)\b/i);
      expect(r.length).toBeLessThan(160);
    }
  });
});

describe('sentenceSpans and groupErrorsBySentence', () => {
  it('splits sentences with offsets and keeps abbreviations together', () => {
    const text = 'Cars, buses, e.g. trams, are common. Mr. Lee agrees!\nNew line here';
    expect(sentenceSpans(text).map((s) => text.slice(s.start, s.end))).toEqual(['Cars, buses, e.g. trams, are common.', 'Mr. Lee agrees!', 'New line here']);
  });

  it('groups slips by sentence in text order', () => {
    const text = 'People thinks it is more easier. That is fine. We discussed about it.';
    const groups = groupErrorsBySentence(findLanguageErrors(text));
    expect(groups.map((g) => g.text)).toEqual(['People thinks it is more easier.', 'We discussed about it.']);
    expect(groups[0]?.errors.map((e) => e.id)).toEqual(['people-verb-s', 'double-comparative']);
  });

  it('pluralises nouns', () => {
    expect(['city', 'person', 'child', 'box', 'day'].map(pluralise)).toEqual(['cities', 'people', 'children', 'boxes', 'days']);
  });
});

/* ------------------------------------------------------------------ the content bank */

type Pack = { kind: string; items: unknown[] };
const writingFiles = import.meta.glob<{ default: Pack }>('../../../content/data/writing/*.json', { eager: true });
const speakingFiles = import.meta.glob<{ default: Pack }>('../../../content/data/speaking/*.json', { eager: true });
const grammarFiles = import.meta.glob<{ default: Pack }>('../../../content/data/grammar/mistakes-*.json', { eager: true });
const packs = [...Object.values(writingFiles), ...Object.values(speakingFiles)].map((m) => m.default);
const itemsOf = <T,>(kind: string) => packs.filter((p) => p.kind === kind).flatMap((p) => p.items as T[]);

type Band6 = { band6?: { text: string } };
type Part1 = { id: string; questions: { sample?: string }[] };
type CueCard = { id: string; sample?: string; part3: { sample?: string }[] };
type Mistake = { wrong: string; right: string };

const task1 = itemsOf<WritingTask1 & Band6>('writing-task1');
const letters = itemsOf<WritingLetter & Band6>('writing-letter');
const task2 = itemsOf<WritingTask2 & Band6>('writing-task2');
const samples = itemsOf<BandSample>('band-samples');
const part1 = itemsOf<Part1>('speaking-part1');
const cues = itemsOf<CueCard>('cue-cards');
const mistakes = Object.values(grammarFiles).flatMap((m) => m.default.items as Mistake[]);

const top = (set: BandSample) => [...set.samples].sort((a, b) => b.band - a.band)[0];
const show = (errors: LanguageError[]) => errors.map((e) => `${e.id}: "${e.found}" in "${e.sentence.text}"`);

describe('model answers in the bank: no false alarms', () => {
  it('has model answers to test against', () => {
    expect(task1.length + letters.length + task2.length).toBeGreaterThan(0);
    expect(samples.length).toBeGreaterThan(0);
    expect(part1.length + cues.length).toBeGreaterThan(0);
  });

  it.each(task1.map((t) => [t.id, t] as const))('Task 1 %s', (_id, t) => {
    expect(show(findLanguageErrors(t.modelAnswer))).toEqual([]);
    expect(show(findLanguageErrors(t.modelAnswer, { wordForms: true }))).toEqual([]);
  });

  it.each(letters.map((l) => [l.id, l] as const))('letter %s', (_id, l) => {
    expect(show(findLanguageErrors(l.modelAnswer, { informal: l.tone === 'informal' }))).toEqual([]);
    expect(show(findLanguageErrors(l.modelAnswer))).toEqual([]);
  });

  it.each(task2.map((t) => [t.id, t] as const))('Task 2 %s', (_id, t) => {
    expect(show(findLanguageErrors(t.modelAnswer, { wordForms: true }))).toEqual([]);
  });

  it.each(samples.map((s) => [s.id, s] as const))('top band sample %s', (_id, s) => {
    expect(show(findLanguageErrors(top(s)?.text ?? '', { wordForms: true }))).toEqual([]);
  });

  it.each(part1.map((p) => [p.id, p] as const))('Speaking Part 1 %s', (_id, p) => {
    for (const q of p.questions) {
      if (!q.sample) continue;
      expect(show(findLanguageErrors(q.sample, { spoken: true }))).toEqual([]);
      expect(show(findLanguageErrors(q.sample))).toEqual([]);
    }
  });

  it.each(cues.map((c) => [c.id, c] as const))('cue card and Part 3 %s', (_id, c) => {
    for (const text of [c.sample, ...c.part3.map((q) => q.sample)]) {
      if (!text) continue;
      expect(show(findLanguageErrors(text, { spoken: true }))).toEqual([]);
      expect(show(findLanguageErrors(text))).toEqual([]);
    }
  });

  it('flags nothing in the corrected sentences of the common-mistakes packs', () => {
    expect(mistakes.length).toBeGreaterThan(0);
    const flagged = mistakes.flatMap((m) => show(findLanguageErrors(m.right, { wordForms: true })));
    expect(flagged).toEqual([]);
  });

  it('catches a fair share of the wrong sentences in the common-mistakes packs', () => {
    const caught = mistakes.filter((m) => findLanguageErrors(m.wrong, { wordForms: true }).length > 0).length;
    expect(caught / mistakes.length).toBeGreaterThan(0.2);
  });

  it('finds real slips in lower band samples', () => {
    const lower = samples.flatMap((s) => [...s.samples].sort((a, b) => a.band - b.band).slice(0, -1));
    const found = lower.flatMap((x) => findLanguageErrors(x.text));
    expect(found.length).toBeGreaterThan(5);
  });
});

/* ------------------------------------------------------------------ the analyser */

describe('analyzeWriting', () => {
  const essay = [
    'Nowadays many people think that technology has changed how we live, and this essay will look at both sides of the question before giving my view.',
    'On the one hand, people says that phones keep families in touch. We discussed about this in class, and most students agreed that it helps.',
    'On the other hand, screens can take time away from sleep and exercise, which matters for health.',
    'In conclusion, I believe technology helps more than it harms, as long as we use it with care.',
  ].join('\n\n');

  it('adds the slips to the analysis and a count to the grammar checklist', () => {
    const a = analyzeWriting(essay, 'task2');
    expect(a.languageErrors.map((e) => e.id)).toEqual(['people-verb-s', 'discuss-about']);
    const check = a.checks.find((c) => c.id === 'common-slips');
    expect(check).toMatchObject({ criterion: 'grammar', status: 'warn' });
    expect(check?.detail).toMatch(/^2 common grammar slips/);
  });

  it('never claims a clean text is free of errors', () => {
    const a = analyzeWriting(essay.replace('people says', 'people say').replace('discussed about', 'discussed'), 'task2');
    expect(a.languageErrors).toEqual([]);
    const check = a.checks.find((c) => c.id === 'common-slips');
    expect(check?.status).toBe('info');
    expect(check?.detail).toMatch(/only knows common mistakes/);
  });

  it('keeps offsets in the text as given, line endings included', () => {
    const text = essay.replace(/\n/g, '\r\n');
    const a = analyzeWriting(text, 'task2');
    for (const e of a.languageErrors) expect(text.slice(e.start, e.end)).toBe(e.found);
  });
});
