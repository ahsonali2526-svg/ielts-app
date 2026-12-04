/**
 * analyzeWriting: offline, honest checks on a Task 1 report, a General Training letter or a Task 2 essay.
 * It measures and spots patterns (length, paragraphing, linking, register, stock phrases ...). It never awards a
 * band: only trained examiners do that, and the UI says so.
 */
import { wordCount } from '@/content/text';
import { buildAdvice } from './advice';
import { findLanguageErrors, type LanguageError } from './errors';
import {
  COMPARISON_SIGNALS, CONCLUSION_SIGNALS, EXAMPLE_SIGNALS, GENERALISATIONS, GENERIC_OPENERS, HEDGES, OPINION_PROMPT, OVERVIEW_SIGNALS,
  PLAIN_WORDS, POSITION_SIGNALS, PURPOSE_SIGNALS, PURPOSE_SIGNALS_INFORMAL, SUBORDINATORS,
} from './lexicon';
import { frameLetter } from './letter';
import {
  analyseLinkers, copiedFromPrompt, countFigures, countPhrases, findCliches, findMisspellings, findWordForms, informalFeatures,
  passiveEstimate, repeatedOpeners, repeatedWords,
} from './signals';
import { collect, mattr, paragraphSpans, preview, splitSentences, wordTokens } from './text';
import type { AnalyzeOptions, CheckItem, CheckStatus, WritingAnalysis, WritingTaskKind } from './types';

/** Official minimum length per task. */
export const MIN_WORDS: Readonly<Record<WritingTaskKind, number>> = { task1: 150, letter: 150, task2: 250 };
/** Our design threshold (not official): past this, length starts to cost time needed elsewhere. */
export const LONG_WORDS: Readonly<Record<WritingTaskKind, number>> = { task1: 220, letter: 220, task2: 350 };
/** Recommended time per task in minutes. */
export const TASK_MINUTES: Readonly<Record<WritingTaskKind, number>> = { task1: 20, letter: 20, task2: 40 };
export const LONG_SENTENCE = 35;

export type AnalysisCore = Omit<WritingAnalysis, 'checks' | 'suggestions' | 'strengths'>;

function lengthStatus(words: number, task: WritingTaskKind): WritingAnalysis['length'] {
  const min = MIN_WORDS[task];
  const missing = Math.max(0, min - words);
  if (words === 0) return { status: 'empty', missing };
  if (words <= 20) return { status: 'tiny', missing };
  if (words < min) return { status: 'short', missing };
  if (words < min + 10) return { status: 'near', missing };
  return { status: words > LONG_WORDS[task] ? 'long' : 'good', missing };
}

function paragraphHint(task: WritingTaskKind, count: number, words: number): { status: CheckStatus; message: string } {
  if (words < 40) return { status: 'info', message: 'Write a little more, then check your paragraphs.' };
  if (task === 'task2') {
    if (count <= 1) return { status: 'warn', message: 'Split your essay into paragraphs: an introduction, two or three body paragraphs and a conclusion.' };
    if (count <= 3) return { status: 'warn', message: `${count} paragraphs. Task 2 essays usually work best in four or five: introduction, two or three body paragraphs, conclusion.` };
    if (count <= 5) return { status: 'pass', message: `${count} paragraphs: a clear essay shape.` };
    return { status: 'info', message: `${count} paragraphs. Check each has one main idea, and join any that share one.` };
  }
  if (task === 'task1') {
    if (count <= 1) return { status: 'warn', message: 'Use paragraphs: an introduction, an overview and one or two paragraphs of detail.' };
    if (count === 2) return { status: 'info', message: 'Three or four paragraphs usually work best: introduction, overview, then the details in groups.' };
    if (count <= 4) return { status: 'pass', message: `${count} paragraphs: introduction, overview and grouped details.` };
    return { status: 'info', message: `${count} paragraphs is a lot for a short report. Group details that belong together.` };
  }
  if (count <= 1) return { status: 'warn', message: 'Give each bullet point its own paragraph, with an opening line and a closing line.' };
  if (count === 2) return { status: 'info', message: 'Three bullet points usually need three body paragraphs, plus a short opening and closing.' };
  return { status: 'pass', message: `${count} paragraphs between the greeting and the sign-off: a clear letter layout.` };
}

function shortLimit(task: WritingTaskKind, index: number, total: number): number {
  const edge = index === 0 || index === total - 1;
  if (task === 'task2') return edge ? 20 : 45;
  if (task === 'task1') return 15;
  return edge ? 0 : 20; // letters: one-line openings and closings are normal
}

const FIRST_PERSON = /\b(?:I|[Mm]e|[Mm]y|[Mm]ine|[Ww]e|[Oo]ur|[Oo]urs|us)\b/g;

export function analyzeWriting(text: string, task: WritingTaskKind, options: AnalyzeOptions = {}): WritingAnalysis {
  const raw = typeof text === 'string' ? text.replace(/\r\n?/g, '\n') : '';
  const minWords = MIN_WORDS[task] ?? 150;
  const words = wordCount(raw);

  // Formal letters should say why they are writing at once; a letter to a friend may open with a few friendly lines
  // ("How are you? I hope ...") before the invitation or news.
  const purposeTest = (body: string, register: string | null) =>
    splitSentences(paragraphSpans(body).slice(0, 2).map((p) => p.text).join(' '))
      .slice(0, register === 'informal' ? 4 : 2)
      .some((s) => PURPOSE_SIGNALS.test(s) || (register === 'informal' && PURPOSE_SIGNALS_INFORMAL.test(s)));
  const frame = task === 'letter' ? frameLetter(raw, options.tone, purposeTest) : null;
  const body = frame ? frame.body : raw;

  const paras = paragraphSpans(body).map((p) => p.text);
  const perParagraph = paras.map(splitSentences);
  const sentences = perParagraph.flat();
  const sentenceLengths = sentences.map(wordCount);
  const paragraphWords = paras.map(wordCount);
  const totalSentenceWords = sentenceLengths.reduce((a, b) => a + b, 0);
  const avgSentenceLength = sentences.length ? Math.round((totalSentenceWords / sentences.length) * 10) / 10 : 0;

  const longSentences = sentences
    .map((s, index) => ({ index, words: sentenceLengths[index] ?? 0, preview: preview(s) }))
    .filter((s) => s.words > LONG_SENTENCE);
  const shortParagraphs =
    words >= 60
      ? paragraphWords.map((w, index) => ({ index, words: w })).filter((p) => p.words < shortLimit(task, p.index, paras.length))
      : [];

  const tokens = wordTokens(body);
  const variety = mattr(tokens);
  const register = frame?.signals.register ?? null;

  let overview: AnalysisCore['overview'] = null;
  if (task === 'task1') {
    const concludes = /\b(?:in conclusion|to conclude)\b/i.test(body);
    overview = { found: false, paragraph: null, phrase: null, concludes };
    outer: for (let p = 0; p < perParagraph.length; p += 1) {
      for (const s of perParagraph[p] ?? []) {
        const m = s.match(OVERVIEW_SIGNALS);
        if (m) {
          overview = { found: true, paragraph: p, phrase: m[0], concludes };
          break outer;
        }
      }
    }
  }

  let position: AnalysisCore['position'] = null;
  let conclusion: AnalysisCore['conclusion'] = null;
  if (task === 'task2') {
    const find = (t: string | undefined) => (t ? collect(t, POSITION_SIGNALS).examples : []);
    const last = paras.length > 1 ? paras[paras.length - 1] : undefined;
    const intro = find(paras[0]);
    const end = find(last);
    const elsewhere = find(paras.slice(1, -1).join('\n'));
    const required = options.essayType
      ? !['problem-solution', 'two-part'].includes(options.essayType)
      : options.prompt
        ? OPINION_PROMPT.test(options.prompt)
        : true;
    position = { intro, conclusion: end, elsewhere, found: intro.length + end.length + elsewhere.length > 0, required };
    const m = last?.match(CONCLUSION_SIGNALS);
    conclusion = { found: Boolean(m), phrase: m ? m[0] : null };
  }

  const hedges = countPhrases(body, HEDGES);
  const firstSentence = sentences[0] ?? '';
  const generic = task === 'task2' ? firstSentence.match(GENERIC_OPENERS) : null;
  const core: AnalysisCore = {
    task,
    minWords,
    words,
    characters: raw.trim().length,
    paragraphs: paras.length,
    paragraphWords,
    sentences: sentences.length,
    sentenceLengths,
    avgSentenceLength,
    longSentences,
    shortParagraphs,
    length: lengthStatus(words, task),
    lexical: {
      mattr: Math.round(variety * 1000) / 1000,
      // Calibrated on the band samples: data reports and letters repeat more words than essays do.
      level: variety >= (task === 'task2' ? 0.85 : 0.8) ? 'good' : variety >= (task === 'task2' ? 0.78 : 0.72) ? 'fair' : 'low',
      uniqueWords: new Set(tokens).size,
      repeated: repeatedWords(tokens),
    },
    linkers: analyseLinkers(perParagraph),
    style: {
      hedges: hedges.slice(0, 8),
      hedgeCount: hedges.reduce((a, h) => a + h.count, 0),
      passiveEstimate: passiveEstimate(body),
      complexShare: sentences.length ? sentences.filter((s) => SUBORDINATORS.test(s)).length / sentences.length : 0,
      figures: countFigures(body),
      comparisons: collect(body, COMPARISON_SIGNALS).count,
      examples: collect(body, EXAMPLE_SIGNALS).count,
      generalisations: collect(body, GENERALISATIONS).count,
    },
    informal: informalFeatures(body, sentences, task, register),
    firstPerson: collect(body, FIRST_PERSON),
    overview,
    position,
    conclusion,
    letter: frame ? frame.signals : null,
    genericOpening: generic ? generic[0] : null,
    plainWords: countPhrases(body, PLAIN_WORDS).filter((w) => w.count >= 2),
    cliches: findCliches(body),
    misspellings: findMisspellings(wordTokens(raw)),
    wordForms: findWordForms(tokens),
    // Letters are naturally written in the first person, so "I ..." openings are not counted there.
    repeatedOpeners: repeatedOpeners(sentences, task === 'letter' ? ['i'] : []),
    copied: options.prompt ? copiedFromPrompt(body, options.prompt) : null,
    paragraphHint: paragraphHint(task, paras.length, words),
    // Offsets refer to the text exactly as given, so the feedback view can mark the words in place.
    languageErrors: findLanguageErrors(typeof text === 'string' ? text : '', {
      informal: register === 'informal' || options.tone === 'informal',
    }),
  };
  const advice = buildAdvice(core);
  return { ...core, ...advice, checks: [...advice.checks, ...slipChecks(core.languageErrors, words)] };
}

/** Checklist lines for the common-slips checker. Never claims the text is free of errors. */
function slipChecks(errors: readonly LanguageError[], words: number): CheckItem[] {
  if (words < 40) return [];
  const grammar = errors.filter((e) => e.criterion === 'grammar');
  const lexical = errors.filter((e) => e.criterion === 'lexical');
  const sample = (list: readonly LanguageError[]) => {
    const first = list[0];
    if (!first) return '';
    return ` For example: ${first.found} → ${first.fix || 'leave out'}.`;
  };
  const out: CheckItem[] = [
    grammar.length
      ? {
          id: 'common-slips',
          criterion: 'grammar',
          status: 'warn',
          label: 'Common slips',
          detail: `${grammar.length === 1 ? 'One common grammar slip' : `${grammar.length} common grammar slips`} to check, listed under Sentences to check.${sample(grammar)}`,
        }
      : {
          id: 'common-slips',
          criterion: 'grammar',
          status: 'info',
          label: 'Common slips',
          detail: 'None of the common slips we look for. This check only knows common mistakes, so read your answer through too.',
        },
  ];
  if (lexical.length) {
    out.push({
      id: 'word-choice',
      criterion: 'lexical',
      status: 'warn',
      label: 'Word choice',
      detail: `${lexical.length === 1 ? 'One word choice' : `${lexical.length} word choices`} to check, listed under Sentences to check.${sample(lexical)}`,
    });
  }
  return out;
}
