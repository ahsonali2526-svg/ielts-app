import { describe, expect, it } from 'vitest';
import { MessageCircle } from 'lucide-react';
import { loadAllCueCards, loadAllPart1, loadPronunciation, manifest } from '@/content';
import { cueSubject, filterPart1, groupCueCards, lowerFirst, part1Look, sortPart1, CUE_CATEGORY_META } from './topics';
import { buildInterview, estimateInterviewSeconds, greeting, partsOf, planInterview, ANSWER_LIMITS } from './interview';
import {
  chunkText, countStressed, isStressCorrect, mergePacks, pairRounds, parseMarked, scorePct, scoreVerdict, sharedSpellings,
  stressPattern, stressRounds, stressedForm,
} from './pronunciation';
import { answerTiming, clock, joinTranscripts, plural, spokenLength, summarise } from './session';

describe('topics', () => {
  it('gives every Part 1 topic in the bank its own pictogram', () => {
    const fallback = manifest.part1.filter((e) => part1Look(e.id, e.topic).icon === MessageCircle && e.id !== 'p1-names');
    expect(fallback.map((e) => e.id)).toEqual([]);
  });

  it('matches unknown topics by keyword and falls back to a speech bubble', () => {
    expect(part1Look('p1-something-new', 'Listening to music').icon).toBe(part1Look('p1-music').icon);
    expect(part1Look('p1-zzz', 'Zzz').icon).toBe(MessageCircle);
    expect(part1Look('p1-constructor').icon).toBe(MessageCircle);
    expect(part1Look('p1-work').from).toMatch(/^#/);
  });

  it('puts core frames first and keeps bank order otherwise', () => {
    const list = [{ id: 'a', frame: 'general' as const }, { id: 'b', frame: 'core' as const }, { id: 'c', frame: 'general' as const }];
    expect(sortPart1(list).map((e) => e.id)).toEqual(['b', 'a', 'c']);
  });

  it('filters topics by every typed word', () => {
    const list = [{ topic: 'Public transport' }, { topic: 'Sport and exercise' }, { topic: 'Social media' }];
    expect(filterPart1(list, 'sport')).toHaveLength(2);
    expect(filterPart1(list, 'public sport')).toHaveLength(1);
    expect(filterPart1(list, '  ')).toHaveLength(3);
  });

  it('groups cue cards in category order and drops empty groups', () => {
    const groups = groupCueCards([{ category: 'place' }, { category: 'person' }, { category: 'place' }, { category: 'mystery' }]);
    expect(groups.map((g) => g.category)).toEqual(['person', 'place', 'mystery']);
    expect(groups[1]?.items).toHaveLength(2);
    expect(groups[2]?.label).toBe('Other');
    expect(Object.keys(CUE_CATEGORY_META)).toHaveLength(10);
  });

  it('turns a card title into the examiner subject', () => {
    expect(cueSubject('Describe a teacher who had a strong influence on you.')).toBe('a teacher who had a strong influence on you');
    expect(cueSubject('Talk about a hobby.')).toBe('a hobby');
    expect(lowerFirst('Your home')).toBe('your home');
    expect(lowerFirst('TV shows')).toBe('TV shows');
    expect(lowerFirst('')).toBe('');
  });
});

describe('interview plan', () => {
  const bank = {
    part1: [
      { id: 'p1-work', frame: 'core' as const }, { id: 'p1-study', frame: 'core' as const }, { id: 'p1-hometown', frame: 'core' as const },
      { id: 'p1-music', frame: 'general' as const }, { id: 'p1-food', frame: 'general' as const }, { id: 'p1-tea', frame: 'general' as const },
    ],
    cueCards: [{ id: 'cc-a' }, { id: 'cc-b' }],
  };

  it('picks one opening frame and two everyday topics, deterministically', () => {
    const a = planInterview(bank, { seed: 7 });
    const b = planInterview(bank, { seed: 7 });
    expect(a).toEqual(b);
    expect(a?.part1).toHaveLength(3);
    expect(['p1-work', 'p1-study', 'p1-hometown']).toContain(a?.part1[0]);
    expect(new Set(a?.part1).size).toBe(3);
    expect(a?.perTopic).toEqual([4, 3, 3]);
  });

  it('honours the chosen opening frame and cue card', () => {
    expect(planInterview(bank, { seed: 1, first: 'study' })?.part1[0]).toBe('p1-study');
    expect(planInterview(bank, { seed: 2, first: 'home' })?.part1[0]).toBe('p1-hometown');
    expect(planInterview(bank, { seed: 3, cueId: 'cc-b' })?.cueId).toBe('cc-b');
    expect(planInterview(bank, { seed: 3, cueId: 'missing' })?.cueId).toMatch(/^cc-/);
  });

  it('copes with tiny or empty banks', () => {
    expect(planInterview({ part1: [], cueCards: [] }, { seed: 1 })).toBeNull();
    const one = planInterview({ part1: [{ id: 'p1-work', frame: 'core' }], cueCards: [] }, { seed: 1 });
    expect(one).toMatchObject({ part1: ['p1-work'], cueId: null });
  });

  it('builds a full interview from real content', async () => {
    const packs = await loadAllPart1();
    const topics = packs.flatMap((p) => p.items);
    const cards = (await loadAllCueCards()).flatMap((p) => p.items);
    const plan = planInterview(manifest, { seed: 42 });
    expect(plan).not.toBeNull();
    if (!plan) return;
    const card = cards.find((c) => c.id === plan.cueId) ?? null;
    const steps = buildInterview(plan, topics, card, 15);
    expect(steps[0]).toMatchObject({ kind: 'ask', warmUp: true });
    expect(steps[0]?.say).toContain('Good afternoon');
    expect(steps.filter((s) => s.kind === 'ask' && s.part === 1 && !s.warmUp)).toHaveLength(10);
    expect(steps.map((s) => s.kind)).toContain('prep');
    expect(steps.map((s) => s.kind)).toContain('long-turn');
    expect(steps.at(-1)?.kind).toBe('end');
    expect(partsOf(steps)).toEqual([1, 2, 3]);
    const p3 = steps.filter((s) => s.part === 3 && s.kind === 'ask');
    expect(p3.length).toBeGreaterThanOrEqual(4);
    expect(p3[0]?.lead).toContain("We've been talking about");
    const ids = steps.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of steps) expect(s.say).not.toMatch(/—|\bsimply\b|\bjust\b/);
    const minutes = estimateInterviewSeconds(steps) / 60;
    expect(minutes).toBeGreaterThan(9);
    expect(minutes).toBeLessThan(17);
  });

  it('runs Part 1 only when there is no card', () => {
    const steps = buildInterview({ part1: ['p1-x'], perTopic: [2], cueId: null, seed: 1 }, [
      { id: 'p1-x', topic: 'Your home', frame: 'core', vocabulary: [], questions: [{ q: 'Where do you live?', sample: 's' }, { q: 'Do you like it?', sample: 's' }, { q: 'Third?', sample: 's' }] },
    ], null);
    expect(steps.map((s) => s.kind)).toEqual(['ask', 'ask', 'ask', 'end']);
    expect(steps[1]?.say).toContain("Let's talk about your home.");
    expect(partsOf(steps)).toEqual([1]);
    expect(ANSWER_LIMITS.longTurn).toBe(120);
  });

  it('greets by the time of day', () => {
    expect(greeting(8)).toBe('Good morning');
    expect(greeting(13)).toBe('Good afternoon');
    expect(greeting(21)).toBe('Good evening');
    expect(greeting(2)).toBe('Good evening');
  });
});

describe('pronunciation', () => {
  const set = { pairs: [['ship', 'sheep'], ['bit', 'beat'], ['fill', 'feel']] as [string, string][] };

  it('builds balanced, seeded minimal-pair rounds that use every pair first', () => {
    const rounds = pairRounds(set, 6, 'x');
    expect(rounds).toHaveLength(6);
    expect(pairRounds(set, 6, 'x')).toEqual(rounds);
    expect(new Set(rounds.slice(0, 3).map((r) => r.words[0])).size).toBe(3);
    const firsts = rounds.filter((r) => r.answer === 0).length;
    expect(Math.abs(firsts - (rounds.length - firsts))).toBeLessThanOrEqual(1);
    expect(pairRounds({ pairs: [] }, 5, 1)).toEqual([]);
  });

  it('marks and formats word stress', () => {
    const w = { syllables: ['in', 'teres', 'ting'], stress: 0 };
    expect(isStressCorrect(w, 0)).toBe(true);
    expect(isStressCorrect(w, 1)).toBe(false);
    expect(stressedForm(w)).toBe('IN-teres-ting');
    expect(stressPattern({ syllables: ['re', 'cord'], stress: 1 })).toEqual([false, true]);
  });

  it('finds spellings shared by a noun and a verb', () => {
    expect([...sharedSpellings([{ word: 'record' }, { word: 'Record' }, { word: 'table' }])]).toEqual(['record']);
  });

  it('parses shadowing mark-up into chunks with stressed words', () => {
    const chunks = parseMarked('I USUALLY get UP at about SEVEN, / have a QUICK BREAKFAST', 'I usually get up at about seven, have a quick breakfast');
    expect(chunks).toHaveLength(2);
    expect(chunks[0]?.[0]).toEqual({ text: 'I', stressed: false });
    expect(chunks[0]?.[1]).toEqual({ text: 'usually', stressed: true });
    expect(countStressed(chunks)).toBe(5);
    expect(chunkText(chunks[1] ?? [])).toBe('have a quick breakfast');
    const loose = parseMarked('My FLAT is NICE / REALLY');
    expect(loose.map((c) => c.length)).toEqual([4, 1]);
    expect(loose[0]?.[1]).toEqual({ text: 'flat', stressed: true });
  });

  it('merges every pack in the bank, and every shadowing line lines up with its plain text', async () => {
    const bank = mergePacks(await loadPronunciation());
    expect(bank.wordStress.length).toBeGreaterThan(0);
    for (const w of bank.wordStress) expect(w.stress).toBeLessThan(w.syllables.length);
    for (const line of bank.shadowing) {
      const chunks = parseMarked(line.marked, line.text);
      expect(countStressed(chunks), line.id).toBeGreaterThan(0);
      expect(chunks.flat().map((w) => w.text).join(' '), line.id).toBe(line.text.trim().split(/\s+/).join(' '));
    }
    expect(stressRounds(bank.wordStress, 10, 3)).toHaveLength(Math.min(10, bank.wordStress.length));
    expect(stressRounds(bank.wordStress, 10, 3, true).every((w) => w.pos)).toBe(true);
  });

  it('merges duplicates once and drops broken stress entries', () => {
    const pack = { kind: 'pronunciation' as const, id: 'a', title: 'A', wordStress: [{ id: 'w', word: 'x', syllables: ['a', 'b'], stress: 5 }], tongueTwisters: [{ id: 't', text: 'x', focus: 'y' }] };
    const bank = mergePacks([pack, { ...pack, id: 'b' }]);
    expect(bank.tongueTwisters).toHaveLength(1);
    expect(bank.wordStress).toHaveLength(0);
  });

  it('scores kindly', () => {
    expect(scorePct(7, 10)).toBe(70);
    expect(scorePct(0, 0)).toBe(0);
    expect(scoreVerdict(10, 10)).toBe('Perfect ear!');
    expect(scoreVerdict(1, 10)).toBe('Keep practising');
  });
});

describe('session summaries', () => {
  it('joins transcripts into sentences', () => {
    expect(joinTranscripts(['hello there', undefined, ' ', 'Fine, thanks.'])).toBe('hello there. Fine, thanks.');
  });

  it('summarises answers, leaving the warm-up out', () => {
    const s = summarise([
      { id: 'w', part: 1, question: 'Name?', seconds: 4, recorded: true, warmUp: true },
      { id: 'a', part: 1, question: 'Q1', seconds: 18, recorded: true, transcript: 'I work in sales' },
      { id: 'b', part: 1, question: 'Q2', seconds: 3, recorded: false },
      { id: 'c', part: 3, question: 'Q3', seconds: 90, recorded: true },
    ]);
    expect(s).toMatchObject({ answers: 3, recorded: 2, seconds: 111, averageSeconds: 37, onTarget: 1, short: 1, long: 1 });
    expect(s.transcript).toBe('I work in sales.');
    expect(summarise([])).toMatchObject({ answers: 0, averageSeconds: 0, transcript: '' });
  });

  it('labels answer length against the part target', () => {
    expect(answerTiming(18, 1)).toEqual({ label: 'On target', tone: 'good' });
    expect(answerTiming(2, 1).tone).toBe('warn');
    expect(answerTiming(200, 2).tone).toBe('info');
  });

  it('formats times and counts', () => {
    expect(clock(75)).toBe('1:15');
    expect(clock(Number.NaN)).toBe('0:00');
    expect(spokenLength(40)).toBe('40 s');
    expect(spokenLength(120)).toBe('2 min');
    expect(spokenLength(75)).toBe('1 min 15 s');
    expect(plural(1, 'question')).toBe('1 question');
    expect(plural(3, 'question')).toBe('3 questions');
  });
});
