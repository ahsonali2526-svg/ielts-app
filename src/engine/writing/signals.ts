/** Individual detectors used by analyzeWriting. Pure functions over plain strings. */
import { normalizeForSearch } from '@/content/text';
import {
  CLICHES, ED_ADJECTIVES, INFORMAL_WORDS, IRREGULAR_PARTICIPLES, LINKER_LABELS, LINKERS, MISSPELLINGS, STOP_WORDS,
  UNCOUNTABLE_PLURALS, type LinkerDef,
} from './lexicon';
import { collect, escapeRegExp, stripQuotations, wordTokens } from './text';
import type { CountedPhrase, InformalFeature, LetterTone, LinkerFunction, WritingAnalysis, WritingTaskKind } from './types';

/* ------------------------------------------------------------------ linkers */

const LINKER_RES: { def: LinkerDef; re: RegExp }[] = [...LINKERS]
  .sort((a, b) => b.phrase.length - a.phrase.length)
  .map((def) => ({ def, re: new RegExp(`\\b${escapeRegExp(def.phrase)}\\b`, 'gi') }));

function atSentenceStart(sentence: string, index: number): boolean {
  return /^[\s"'“‘(]*$/.test(sentence.slice(0, index));
}

/**
 * Share of sentences opening with a linking adverbial at which openings read as mechanical (a warning), and the
 * gentler level at which they are worth a note. Calibrated on the bank: model answers stay under 0.4, band 8
 * samples under 0.2, while band 5.5 to 6.5 samples sit between 0.3 and 0.65.
 */
export const STACKING_SHARE = 0.5;
export const BUSY_OPENINGS_SHARE = 0.4;

/** Linkers per function, overuse and sentence-initial stacking. Runs are counted within a paragraph. */
export function analyseLinkers(paragraphs: readonly (readonly string[])[]): WritingAnalysis['linkers'] {
  const counts = new Map<string, { def: LinkerDef; count: number }>();
  const initial: boolean[] = [];
  /** Index of the first sentence of every paragraph after the first: a run of openers stops there. */
  const breaks = new Set<number>();
  let offset = 0;
  for (const p of paragraphs) {
    if (offset > 0) breaks.add(offset);
    offset += p.length;
  }
  const sentences = paragraphs.flat();
  for (const sentence of sentences) {
    const taken: [number, number][] = [];
    let opens = false;
    for (const { def, re } of LINKER_RES) {
      re.lastIndex = 0;
      for (const m of sentence.matchAll(re)) {
        const start = m.index;
        const end = start + m[0].length;
        if (taken.some(([a, b]) => start < b && end > a)) continue;
        const isInitial = atSentenceStart(sentence, start);
        if (def.initialOnly && !isInitial) continue;
        if (def.afterComma && !isInitial && !/,\s*$/.test(sentence.slice(0, start))) continue;
        // "for a while", "worth a while": time, not contrast.
        if (def.phrase === 'while' && /\b(?:a|the|worth)\s+$/i.test(sentence.slice(0, start))) continue;
        taken.push([start, end]);
        const entry = counts.get(def.phrase) ?? { def, count: 0 };
        entry.count += 1;
        counts.set(def.phrase, entry);
        if (isInitial && def.adverbial) opens = true;
      }
    }
    initial.push(opens);
  }

  const byFunction = (Object.keys(LINKER_LABELS) as LinkerFunction[])
    .map((fn) => ({
      fn,
      label: LINKER_LABELS[fn],
      items: [...counts.values()].filter((e) => e.def.fn === fn).map((e) => ({ phrase: e.def.phrase, count: e.count })).sort((a, b) => b.count - a.count),
    }))
    .filter((g) => g.items.length > 0);
  const overused = [...counts.values()]
    .filter((e) => e.count >= (e.def.conjunction ? 4 : 3))
    .map((e) => ({ phrase: e.def.phrase, count: e.count }))
    .sort((a, b) => b.count - a.count);

  let run = 0;
  let initialRun = 0;
  initial.forEach((opens, i) => {
    if (breaks.has(i)) run = 0;
    run = opens ? run + 1 : 0;
    initialRun = Math.max(initialRun, run);
  });
  const opened = initial.filter(Boolean).length;
  const initialShare = sentences.length ? opened / sentences.length : 0;
  const total = [...counts.values()].reduce((sum, e) => sum + e.count, 0);
  return {
    total,
    distinct: counts.size,
    byFunction,
    overused,
    initialShare,
    initialRun,
    // About half of all sentences, or four in a row, opening with a connector reads as mechanical.
    stacking: sentences.length >= 5 && (initialShare >= STACKING_SHARE || initialRun >= 4),
  };
}

/* ------------------------------------------------------------------ word lists */

export function countPhrases(text: string, phrases: readonly string[]): CountedPhrase[] {
  const out: CountedPhrase[] = [];
  for (const phrase of phrases) {
    const { count } = collect(text, new RegExp(`\\b${escapeRegExp(phrase)}\\b`, 'gi'));
    if (count > 0) out.push({ phrase, count });
  }
  return out.sort((a, b) => b.count - a.count);
}

/** Stock phrases, longest first so "a hotly debated topic" is not also counted as "hotly debated". */
export function findCliches(text: string): CountedPhrase[] {
  let folded = normalizeForSearch(text);
  const out: CountedPhrase[] = [];
  for (const phrase of [...CLICHES].sort((a, b) => b.length - a.length)) {
    const needle = normalizeForSearch(phrase);
    let count = 0;
    let at = folded.indexOf(needle);
    while (at >= 0) {
      const before = at === 0 ? ' ' : (folded[at - 1] as string);
      const after = folded[at + needle.length] ?? ' ';
      if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) {
        count += 1;
        folded = folded.slice(0, at) + '#'.repeat(needle.length) + folded.slice(at + needle.length);
      }
      at = folded.indexOf(needle, at + 1);
    }
    if (count > 0) out.push({ phrase, count });
  }
  return out;
}

export function findListed(tokens: readonly string[], list: Readonly<Record<string, string>>): { wrong: string; right: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const t of tokens) if (Object.hasOwn(list, t)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].map(([wrong, count]) => ({ wrong, right: list[wrong] as string, count })).sort((a, b) => b.count - a.count);
}

export const findMisspellings = (tokens: readonly string[]) => findListed(tokens, MISSPELLINGS);
export const findWordForms = (tokens: readonly string[]) => findListed(tokens, UNCOUNTABLE_PLURALS);

/** Content words used three times or more ("child" and "childs" are not merged; "school" and "schools" are). */
export function repeatedWords(tokens: readonly string[], limit = 8): CountedPhrase[] {
  const counts = new Map<string, number>();
  for (const t of tokens) {
    if (t.length < 3 || STOP_WORDS.has(t)) continue;
    counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  for (const [word, count] of [...counts.entries()]) {
    if (word.endsWith('s') && !word.endsWith('ss')) {
      const single = word.slice(0, -1);
      if (counts.has(single)) {
        counts.set(single, (counts.get(single) ?? 0) + count);
        counts.delete(word);
      }
    }
  }
  return [...counts.entries()]
    .filter(([, c]) => c >= 3)
    .map(([phrase, count]) => ({ phrase, count }))
    .sort((a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase))
    .slice(0, limit);
}

/** Openers judged by two words when the first is an article or preposition ("The number", "In addition"). */
const TWO_WORD_OPENERS = new Set(['the', 'a', 'an', 'in', 'on', 'at', 'for', 'as', 'to', 'of', 'by', 'with', 'from']);

/** Sentence openers used three times or more, when they start at least a fifth of the sentences. */
export function repeatedOpeners(sentences: readonly string[], ignore: readonly string[] = []): CountedPhrase[] {
  const counts = new Map<string, { shown: string; count: number }>();
  for (const s of sentences) {
    const words = s.replace(/^[\s"'“‘(]+/, '').match(/^([\p{L}'’]+)(?:,?\s+([\p{L}'’]+))?/u);
    if (!words?.[1]) continue;
    const first = TWO_WORD_OPENERS.has(words[1].toLowerCase()) && words[2] ? `${words[1]} ${words[2]}` : words[1];
    const key = first.toLowerCase();
    if (ignore.includes(key)) continue;
    const entry = counts.get(key) ?? { shown: first, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  }
  const floor = Math.max(3, Math.ceil(sentences.length / 5));
  return [...counts.values()].filter((e) => e.count >= floor).map((e) => ({ phrase: e.shown, count: e.count })).sort((a, b) => b.count - a.count);
}

/** A rough count of passive verb groups: a form of "be" followed by a past participle. */
export function passiveEstimate(text: string): number {
  let count = 0;
  for (const m of text.matchAll(/\b(?:am|is|are|was|were|be|been|being)\s+(?:not\s+)?(?:[a-z]+ly\s+)?([a-z]+)\b/gi)) {
    const w = (m[1] as string).toLowerCase();
    if (IRREGULAR_PARTICIPLES.has(w)) count += 1;
    else if (w.length > 4 && w.endsWith('ed') && !w.endsWith('eed') && !ED_ADJECTIVES.has(w)) count += 1;
  }
  return count;
}

/** Numbers quoted as data ("42%", "3.5 million", "£649"); four-digit years are left out. */
export function countFigures(text: string): number {
  let count = 0;
  for (const m of text.matchAll(/[£$€]?\d[\d,]*(?:\.\d+)?/g)) {
    const n = m[0].replace(/[£$€,]/g, '');
    if (/^\d{4}$/.test(n) && Number(n) >= 1800 && Number(n) <= 2100) continue;
    count += 1;
  }
  return count;
}

/* ------------------------------------------------------------------ register */

const CONTRACTIONS = /\b(?:[a-z]+n['’]t|[a-z]+['’](?:re|ve|ll|d|m)|(?:it|that|there|here|what|who|where|how|let|he|she)['’]s)\b/gi;

function hurtsFor(task: WritingTaskKind, register: LetterTone | null, kind: InformalFeature['kind'], count: number): boolean {
  if (task !== 'letter') return true;
  const tone = register ?? 'semi-formal';
  if (tone === 'formal') return true;
  if (tone === 'informal') return false;
  // Semi-formal: contractions and the odd "a lot of" are fine; slang and a string of exclamation marks are not.
  if (kind === 'slang') return true;
  if (kind === 'exclamation') return count > 1;
  return false;
}

export function informalFeatures(raw: string, sentences: readonly string[], task: WritingTaskKind, register: LetterTone | null): InformalFeature[] {
  // Quoted speech ('Well done!', "Don't worry") is not the writer's own register.
  const text = stripQuotations(raw);
  const out: InformalFeature[] = [];
  const add = (kind: InformalFeature['kind'], label: string, found: { count: number; examples: string[] }, instead?: string) => {
    if (found.count > 0) out.push({ kind, label, examples: found.examples, count: found.count, instead, hurts: hurtsFor(task, register, kind, found.count) });
  };
  add('contraction', 'Contractions', collect(text, CONTRACTIONS), 'full forms: do not, it is, they are');
  for (const def of INFORMAL_WORDS) add(def.kind, def.label, collect(text, def.pattern), def.instead);
  const bangs = (text.match(/!/g) ?? []).length;
  add('exclamation', 'Exclamation marks', { count: bangs, examples: bangs ? ['!'] : [] }, 'a full stop, with a strong word if you need emphasis');
  if (task !== 'letter') {
    const questions = sentences.filter((s) => /\?["'’”)]*$/.test(stripQuotations(s).trimEnd()));
    const found = { count: questions.length, examples: questions.slice(0, 3) };
    if (found.count > 0) {
      // One question as a hook is a style choice; a string of them reads as conversation.
      out.push({ kind: 'question', label: 'Questions to the reader', examples: found.examples, count: found.count, instead: 'a statement of your view', hurts: found.count >= 2 });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ copying the question */

/** Runs of six or more words copied from the question. */
export function copiedFromPrompt(answer: string, prompt: string, n = 6): { words: number; longest: string } | null {
  const p = wordTokens(prompt);
  const a = wordTokens(answer);
  if (p.length < n || a.length < n) return { words: 0, longest: '' };
  const grams = new Set<string>();
  for (let i = 0; i + n <= p.length; i += 1) grams.add(p.slice(i, i + n).join(' '));
  const marked = new Array<boolean>(a.length).fill(false);
  for (let i = 0; i + n <= a.length; i += 1) {
    if (grams.has(a.slice(i, i + n).join(' '))) for (let k = i; k < i + n; k += 1) marked[k] = true;
  }
  let words = 0;
  let best: [number, number] = [0, 0];
  let runStart = -1;
  for (let i = 0; i <= a.length; i += 1) {
    if (i < a.length && marked[i]) {
      words += 1;
      if (runStart < 0) runStart = i;
    } else if (runStart >= 0) {
      if (i - runStart > best[1] - best[0]) best = [runStart, i];
      runStart = -1;
    }
  }
  return { words, longest: a.slice(best[0], best[1]).join(' ') };
}
