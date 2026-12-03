/**
 * Fluency indicators for spoken answers. Pure functions: no browser APIs, safe to unit test and to run anywhere.
 *
 * Everything here is a PRACTICE INDICATOR, never an IELTS score. IELTS publishes no words-per-minute target and no
 * software can award a Speaking band offline, so the UI must say "practice indicator" (docs/research/speaking.md
 * sections 8.1 and 10.3).
 *
 * Thresholds come from docs/research/speaking.md section 8.2 ("Metrics software can compute"):
 *   speech rate    under 90 wpm slow, 90-110 careful, 110-160 comfortable zone, 160-180 fast, over 180 check clarity
 *   fillers        fluent speakers average roughly 2-3 filled pauses per 100 words; flag one filler above ~3 per 100
 *   diversity      MATTR with a 50-word window (plain type-token ratio is biased by answer length)
 *   markers        encourage 4+ different discourse markers in a Part 2 talk
 *   silent pauses  250 ms or more counts as a pause; phonation ratio under 50% very hesitant, 50-65% hesitant
 *   talk length    Part 2 under 60 s is too short, 90-120 s is the target (section 1.2: the examiner stops at 2 min)
 * The research file marks these defaults as uncalibrated, so treat them as friendly guidance and keep them here in
 * one place where they are easy to tune.
 */

/* ------------------------------------------------------------------ constants */

/** Speech-rate comfort zone in words per minute (speaking.md 8.2). */
export const PACE = { slow: 90, min: 110, max: 160, veryFast: 180 } as const;

/** Window size for the moving-average type-token ratio. */
export const MATTR_WINDOW = 50;

export type PaceVerdict = 'too slow' | 'good' | 'too fast';
export type PaceZone = 'slow' | 'careful' | 'comfortable' | 'fast' | 'very fast';

export type LinkerGroup = 'adding' | 'contrasting' | 'examples' | 'sequencing' | 'reasons' | 'opinion' | 'hedging';

interface LinkerGroupDef {
  label: string;
  /** Phrases we detect. Lowercase, straight apostrophes. */
  phrases: readonly string[];
  /** Natural spoken choices to suggest (speaking.md 6.4). */
  suggestions: readonly string[];
}

/**
 * Discourse markers by function. Spoken forms first (speaking.md 6.3 and 6.4); essay connectors are detected too so
 * we can point out when one sounds too formal for speech.
 */
export const LINKER_GROUPS: Readonly<Record<LinkerGroup, LinkerGroupDef>> = {
  adding: {
    label: 'Adding',
    phrases: [
      'also', 'as well', 'as well as', 'on top of that', 'and another thing', 'another thing is', 'besides',
      "what's more", 'plus', 'not only', 'in addition', 'moreover', 'furthermore', 'additionally',
    ],
    suggestions: ['on top of that', 'and another thing is', 'as well'],
  },
  contrasting: {
    label: 'Contrasting',
    phrases: [
      'but', 'however', 'although', 'though', 'even though', 'whereas', 'on the other hand', 'having said that',
      'that said', 'then again', 'mind you', 'in contrast', 'despite', 'in spite of', 'instead', 'rather than',
      'compared with', 'compared to', 'unlike', 'nevertheless', 'nonetheless', 'on the contrary',
    ],
    suggestions: ['having said that', 'but then again', 'whereas'],
  },
  examples: {
    label: 'Giving examples',
    phrases: [
      'for example', 'for instance', 'such as', "let's say", 'a good example', 'one example', 'in particular',
      'especially', 'particularly', 'to give you an example', 'a case in point',
    ],
    suggestions: ['for instance', 'take my city, for example', 'especially'],
  },
  sequencing: {
    label: 'Sequencing',
    phrases: [
      'first', 'firstly', 'first of all', 'to begin with', 'to start with', 'at first', 'second', 'secondly', 'then',
      'and then', 'next', 'after that', 'afterwards', 'later on', 'before that', 'at the same time', 'meanwhile',
      'eventually', 'in the end', 'finally', 'lastly', 'as soon as', 'last but not least',
    ],
    suggestions: ['to begin with', 'after that', 'in the end'],
  },
  reasons: {
    label: 'Reasons and results',
    phrases: [
      'because', 'because of', 'so', 'so that', "that's why", 'which is why', 'this is because', "that's because",
      'the main reason', 'the reason is', 'as a result', 'which means', 'due to', 'thanks to', 'therefore',
      'consequently', 'thus', 'hence',
    ],
    suggestions: ["that's why", 'as a result', 'the main reason is'],
  },
  opinion: {
    label: 'Opinion',
    phrases: [
      'i think', 'i believe', 'i feel', 'i reckon', "i'd say", 'i would say', 'in my opinion', 'in my view',
      'personally', "as far as i'm concerned", 'as far as i can see', 'from my point of view', 'from my perspective',
      'to my mind', 'if you ask me', 'it seems to me', 'as i see it', "i'm convinced",
    ],
    suggestions: ["I'd say", 'as far as I can see', 'personally'],
  },
  hedging: {
    label: 'Hedging',
    phrases: [
      'i suppose', 'i guess', 'probably', 'perhaps', 'maybe', 'possibly', 'to some extent', 'to an extent',
      'more or less', 'in a way', 'it seems', 'tend to', 'tends to', 'in most cases', 'not necessarily',
      'on the whole', 'generally', 'to be honest', 'as far as i know', 'it depends',
    ],
    suggestions: ['I suppose', 'on the whole', 'it depends'],
  },
};

export const LINKER_ORDER: readonly LinkerGroup[] = [
  'adding', 'contrasting', 'examples', 'sequencing', 'reasons', 'opinion', 'hedging',
];

/** Everyday linkers every learner already uses: fine, but they do not show range on their own. */
const BASIC_LINKERS = new Set(['but', 'so', 'because', 'then', 'and then', 'also', 'first', 'i think', 'maybe']);

/** Essay connectors that sound stiff in conversation (speaking.md 6.4 and myth 16), with a spoken alternative. */
const FORMAL_LINKERS: Readonly<Record<string, string>> = {
  moreover: 'on top of that',
  furthermore: 'and another thing is',
  additionally: 'also',
  'in addition': 'on top of that',
  nevertheless: 'having said that',
  nonetheless: 'even so',
  'on the contrary': 'then again',
  consequently: 'as a result',
  thus: 'so',
  hence: "that's why",
  'a case in point': 'for instance',
  'last but not least': 'and finally',
};

/** Lexical fillers (speaking.md 8.2). "like" is handled separately because it is usually a real word. */
const LEXICAL_FILLERS: readonly string[] = [
  'you know', 'i mean', 'sort of', 'kind of', 'basically', 'actually', 'literally', 'you see', 'and stuff',
  'or something', 'or whatever',
];

/** um, uh, er, erm, ah, hmm, mm ... in any spelling a recogniser might produce. */
const SOUND_FILLER = /^(?:u+h*m+|u+h+|e+r+m*|a+h+|h+m+|m{2,}|eh)$/;

/** "a kind of bird", "that sort of thing": here "kind of" is a real phrase, not a filler. */
const DETERMINERS = new Set([
  'a', 'the', 'this', 'that', 'what', 'some', 'any', 'every', 'each', 'one', 'which', 'all', 'many', 'these',
  'those', 'another', 'other', 'same', 'different', 'best', 'right', 'wrong', 'only', 'new', 'special', 'certain',
]);
const BEFORE_REAL_YOU_KNOW = new Set([
  'do', 'did', 'if', 'as', 'when', 'once', 'that', "don't", "didn't", 'would', 'could', 'should', 'may', 'might',
  'must', 'can', 'will', 'to', 'let', 'sure', 'think',
]);
const AFTER_REAL_YOU_KNOW = new Set([
  'that', 'how', 'what', 'where', 'who', 'why', 'when', 'whether', 'if', 'about', 'the', 'this', 'a', 'my', 'your',
  'him', 'her', 'them', 'it', 'me', 'us', 'each', 'someone', 'something', 'everything', 'nothing',
]);

/** Doubled words that are normal English ("had had") or deliberate emphasis ("very very"). */
const NATURAL_DOUBLES = new Set([
  'had', 'that', 'very', 'really', 'so', 'much', 'many', 'far', 'long', 'more', 'again', 'bye', 'no', 'yes', 'yeah',
  'ha', 'blah', 'knock', 'tut', 'well', 'now', 'oh', 'wow', 'day', 'step', 'little',
]);

/** Function words ignored when looking for over-used content words. */
const STOPWORDS = new Set(
  (
    'a an the and or but if so because as of at by for with about into through during before after above below to ' +
    'from up down in out on off over under again then once here there when where why how all any both each few more ' +
    'most other some such no nor not only own same than too very can will would could should may might must shall ' +
    "do does did doing done have has had having be am is are was were been being i me my mine myself we us our ours " +
    'you your yours he him his she her hers it its they them their theirs what which who whom this that these those ' +
    "it's i'm i've i'd i'll you're you've we're we've they're they've that's there's don't doesn't didn't isn't " +
    "aren't wasn't weren't can't couldn't won't wouldn't shouldn't haven't hasn't hadn't he's she's let's " +
    'really quite just also like well yes yeah okay ok oh thing things lot lots get got go going went gone come ' +
    'came say said think know want make made take took see one two people time way bit kind sort much many something'
  ).split(' '),
);

/* ------------------------------------------------------------------ types */

export interface FillerCount {
  word: string;
  count: number;
  /** `sound` = um / er / erm; `phrase` = like / you know / I mean. */
  kind: 'sound' | 'phrase';
}

export interface WordCount {
  word: string;
  count: number;
}

export interface LinkerUse {
  group: LinkerGroup;
  label: string;
  used: { phrase: string; count: number }[];
  /** Natural spoken options to try next. */
  suggestions: readonly string[];
}

export interface SpeechAnalysis {
  /** Words in the transcript (fillers included, exactly what the learner said). */
  words: number;
  /** Words per minute, pauses included. 0 when the duration is unknown. */
  wpm: number;
  seconds: number;
  fillers: FillerCount[];
  fillerCount: number;
  /** Fillers per 100 words. */
  fillerRate: number;
  uniqueWords: number;
  /** MATTR (50-word window), 0..1. Falls back to plain type-token ratio for answers shorter than the window. */
  lexicalDiversity: number;
  /** Longest stretch of words with no filler, repetition or marked pause. */
  longestWordRun: number;
  /** Immediate repetitions such as "I I think" or "it was it was". `count` = extra copies. */
  repeatedWords: WordCount[];
  repetitionCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  /** False when the transcript has no sentence punctuation (typical of speech recognisers): hide sentence stats. */
  punctuated: boolean;
  /** Linkers used, always all seven groups in display order (`used` may be empty). */
  linkers: LinkerUse[];
  /** Number of different linkers used. */
  linkerVariety: number;
  /** Essay-style connectors that sound stiff in speech. */
  formalLinkers: string[];
  /** Most repeated content words (two or more uses), for paraphrase practice. */
  topWords: WordCount[];
  paceVerdict: PaceVerdict;
  paceZone: PaceZone;
  /** False when there is too little speech to judge pace or range fairly. */
  reliable: boolean;
  /** Two to four friendly, specific suggestions. */
  tips: string[];
}

/* ------------------------------------------------------------------ tokenising */

interface Token {
  /** Lowercase word with straight apostrophes. */
  w: string;
  /** Sentence index. */
  s: number;
  /** Punctuation and spacing between the previous word and this one. */
  gap: string;
  /** Offsets of the word in the original transcript. */
  start: number;
  end: number;
}

/** Abbreviations with dots ("p.m.", "e.g.") first so they stay one word, then ordinary words with ' or - inside. */
const WORD_RE = /(?:\p{L}\.){2,}|[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
const SENTENCE_MARK = /[.!?\n]/;
const ELLIPSIS = /…|\.{2,}/g;
const PAUSE_MARK = /…|\.{2,}|--|—|\s-\s/;

/** Does the text between two words end a sentence? A trailing-off "..." is a pause, not a full stop. */
const endsSentence = (gap: string) => SENTENCE_MARK.test(gap.replace(ELLIPSIS, ''));

/** All the spellings of um / er a recogniser might produce, folded to one label each. */
function soundKey(word: string): string {
  if (word === 'eh') return 'eh';
  if (word.startsWith('u')) return word.includes('m') ? 'um' : 'uh';
  if (word.startsWith('e')) return word.includes('m') ? 'erm' : 'er';
  if (word.startsWith('a')) return 'ah';
  return 'hmm';
}

function tokenise(text: string): { tokens: Token[]; tail: string } {
  const tokens: Token[] = [];
  let last = 0;
  let sentence = 0;
  for (const match of text.matchAll(WORD_RE)) {
    const start = match.index;
    const gap = text.slice(last, start);
    if (tokens.length > 0 && endsSentence(gap)) sentence += 1;
    const end = start + match[0].length;
    tokens.push({ w: match[0].toLowerCase().replace(/’/g, "'").replace(/\.$/, ''), s: sentence, gap, start, end });
    last = end;
  }
  return { tokens, tail: text.slice(last) };
}

/** Count the words in a transcript the same way `analyseSpeech` does. */
export function countSpokenWords(transcript: string): number {
  return tokenise(transcript).tokens.length;
}

/* ------------------------------------------------------------------ phrase matching */

interface PhraseDef {
  words: string[];
  phrase: string;
  group: LinkerGroup | 'filler';
}

function buildPhraseIndex(): Map<string, PhraseDef[]> {
  const index = new Map<string, PhraseDef[]>();
  const add = (phrase: string, group: PhraseDef['group']) => {
    const words = phrase.split(' ');
    const first = words[0];
    if (!first) return;
    const list = index.get(first) ?? [];
    list.push({ words, phrase, group });
    index.set(first, list);
  };
  for (const group of LINKER_ORDER) for (const phrase of LINKER_GROUPS[group].phrases) add(phrase, group);
  for (const phrase of LEXICAL_FILLERS) add(phrase, 'filler');
  // Longest first so "because of" wins over "because" and "and then" over "then".
  for (const list of index.values()) list.sort((a, b) => b.words.length - a.words.length);
  return index;
}

const PHRASE_INDEX = buildPhraseIndex();

function matchAt(tokens: readonly Token[], i: number): PhraseDef | null {
  const first = tokens[i];
  if (!first) return null;
  const candidates = PHRASE_INDEX.get(first.w);
  if (!candidates) return null;
  for (const def of candidates) {
    let ok = true;
    for (let k = 1; k < def.words.length; k += 1) {
      const t = tokens[i + k];
      if (!t || t.w !== def.words[k] || t.s !== first.s) {
        ok = false;
        break;
      }
    }
    if (ok) return def;
  }
  return null;
}

const hasComma = (gap: string | undefined) => gap !== undefined && /[,;…—-]/.test(gap);

/** Is the phrase at [i, i + n) set off by commas (", you know,")? Sentence edges count as a comma. */
function setOff(tokens: readonly Token[], i: number, n: number): boolean {
  const cur = tokens[i];
  const prev = tokens[i - 1];
  const next = tokens[i + n];
  const before = !prev || !cur || prev.s !== cur.s || hasComma(cur.gap);
  // The end of the transcript counts as an edge too ("..., you know").
  const after = !next || !cur || next.s !== cur.s || hasComma(next.gap);
  return before && after;
}

/** Decide whether a matched filler phrase is really a filler in this context (conservative: no false accusations). */
function isRealFiller(def: PhraseDef, tokens: readonly Token[], i: number): boolean {
  const prev = tokens[i - 1]?.w;
  const next = tokens[i + def.words.length]?.w;
  if (setOff(tokens, i, def.words.length) && tokens.length > def.words.length) return true;
  switch (def.phrase) {
    case 'you know':
      return !(prev !== undefined && BEFORE_REAL_YOU_KNOW.has(prev)) && !(next !== undefined && AFTER_REAL_YOU_KNOW.has(next));
    case 'i mean':
      return prev !== 'what' && prev !== 'know' && next !== 'it';
    case 'sort of':
    case 'kind of':
      return !(prev !== undefined && DETERMINERS.has(prev));
    case 'you see':
      return false; // only a filler when set off by commas (handled above)
    default:
      return true;
  }
}

/** "like" is a filler only when it is clearly parenthetical: ", like," / "like, um" / "like like". */
function isFillerLike(tokens: readonly Token[], i: number, tail: string): boolean {
  const cur = tokens[i];
  if (!cur) return false;
  const prev = tokens[i - 1];
  const next = tokens[i + 1];
  if (prev && SOUND_FILLER.test(prev.w)) return true;
  if (next && SOUND_FILLER.test(next.w)) return true;
  if (next && next.w === 'like' && next.s === cur.s) return true;
  const commaBefore = hasComma(cur.gap);
  const commaAfter = next ? hasComma(next.gap) && next.s === cur.s : hasComma(tail);
  const sentenceStart = !prev || prev.s !== cur.s;
  return commaAfter && (commaBefore || sentenceStart);
}

/** Words that start a new clause: after these, "so" joins ideas ("so I went home") rather than intensifying. */
const CLAUSE_STARTERS = new Set([
  'i', 'we', 'you', 'he', 'she', 'they', 'it', "i'm", "it's", "that's", "there's", "we're", "they're", "i've", "i'd",
  'the', 'my', 'our', 'your', 'his', 'her', 'their', 'a', 'an', 'there', 'this', 'that', 'these', 'those', 'people',
  'if', 'when', 'now', 'then', 'what', "let's", 'anyway', 'overall', 'in', 'for', 'yes', 'no', 'basically', 'most',
  'some', 'everyone', 'nobody', 'all',
]);
/** "I think so", "I hope so": here "so" stands for a clause and links nothing. */
const SO_AS_PROFORM = new Set(['think', 'hope', 'guess', 'suppose', 'believe', 'reckon', 'afraid', 'said', 'told', 'thought', 'expect', 'imagine']);
/** "the first time", "my second year": ordinals, not sequencing. */
const ORDINAL_DETERMINERS = new Set(['the', 'my', 'a', 'his', 'her', 'our', 'their', 'its', 'your', 'this', 'that', 'every', 'each']);
/** "next week", "first thing": time expressions, not sequencing. */
const TIME_NOUNS = new Set([
  'week', 'weekend', 'month', 'year', 'day', 'time', 'morning', 'afternoon', 'evening', 'night', 'summer', 'winter',
  'spring', 'autumn', 'term', 'semester', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'door', 'thing', 'place', 'prize',
]);

/** Conservative: count a linker only where it really links ideas, so linker variety is never inflated. */
function isRealLinker(def: PhraseDef, tokens: readonly Token[], i: number): boolean {
  if (def.words.length > 1) return true;
  const cur = tokens[i];
  if (!cur) return false;
  const prev = tokens[i - 1];
  const next = tokens[i + 1];
  const sameSentencePrev = prev && prev.s === cur.s ? prev : undefined;
  const sameSentenceNext = next && next.s === cur.s ? next : undefined;
  switch (def.phrase) {
    case 'so':
      if (sameSentencePrev && SO_AS_PROFORM.has(sameSentencePrev.w)) return false;
      if (!sameSentenceNext) return false; // "... and so." trails off
      return hasComma(sameSentenceNext.gap) || CLAUSE_STARTERS.has(sameSentenceNext.w);
    case 'first':
    case 'second':
    case 'next':
    case 'then':
      if (!sameSentenceNext) return false; // "what happened next?", "I came first.", "back then."
      if (sameSentencePrev && ORDINAL_DETERMINERS.has(sameSentencePrev.w)) return false;
      return !(def.phrase !== 'then' && sameSentenceNext && TIME_NOUNS.has(sameSentenceNext.w));
    default:
      return true;
  }
}

/* ------------------------------------------------------------------ measures */

/** Moving-average type-token ratio: the mean share of different words across every `window`-word stretch. */
export function mattr(words: readonly string[], window: number = MATTR_WINDOW): number {
  const n = words.length;
  if (n === 0) return 0;
  const size = Math.max(1, Math.floor(window));
  if (n <= size) return new Set(words).size / n;
  const counts = new Map<string, number>();
  let types = 0;
  let sum = 0;
  let windows = 0;
  for (let i = 0; i < n; i += 1) {
    const add = words[i] ?? '';
    const c = counts.get(add) ?? 0;
    if (c === 0) types += 1;
    counts.set(add, c + 1);
    if (i >= size) {
      const drop = words[i - size] ?? '';
      const d = (counts.get(drop) ?? 1) - 1;
      if (d === 0) {
        counts.delete(drop);
        types -= 1;
      } else counts.set(drop, d);
    }
    if (i >= size - 1) {
      sum += types / size;
      windows += 1;
    }
  }
  return sum / windows;
}

export function paceZone(wpm: number): PaceZone {
  if (wpm < PACE.slow) return 'slow';
  if (wpm < PACE.min) return 'careful';
  if (wpm <= PACE.max) return 'comfortable';
  if (wpm <= PACE.veryFast) return 'fast';
  return 'very fast';
}

/** Comfort zone of 110-160 words per minute: docs/research/speaking.md section 8.2. */
export function paceVerdict(wpm: number): PaceVerdict {
  if (wpm < PACE.min) return 'too slow';
  if (wpm > PACE.max) return 'too fast';
  return 'good';
}

const round = (value: number, places = 0) => {
  const f = 10 ** places;
  return Math.round(value * f) / f;
};

const bump = (map: Map<string, number>, key: string, by = 1) => map.set(key, (map.get(key) ?? 0) + by);

const sorted = (map: Map<string, number>): WordCount[] =>
  [...map.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));

const quote = (items: readonly string[], max = 2) =>
  items
    .slice(0, max)
    .map((x) => `"${x}"`)
    .join(' and ');

/* ------------------------------------------------------------------ classification (shared) */

/** What each word of a transcript is doing. Phrases mark every word they cover. */
type Mark = 'word' | 'sound' | 'filler' | 'repeat';

interface LinkerSpan {
  /** Token index of the first word. */
  at: number;
  /** Number of words. */
  length: number;
  phrase: string;
  group: LinkerGroup;
}

interface Classified {
  tokens: Token[];
  tail: string;
  marks: Mark[];
  linkerSpans: LinkerSpan[];
  fillerCounts: Map<string, number>;
  fillerKinds: Map<string, FillerCount['kind']>;
  linkerCounts: Map<string, number>;
  linkerGroupOf: Map<string, LinkerGroup>;
  repeatCounts: Map<string, number>;
}

function classify(text: string): Classified {
  const { tokens, tail } = tokenise(text);
  const total = tokens.length;
  const marks: Mark[] = new Array<Mark>(total).fill('word');
  const linkerSpans: LinkerSpan[] = [];
  const fillerCounts = new Map<string, number>();
  const fillerKinds = new Map<string, FillerCount['kind']>();
  const linkerCounts = new Map<string, number>();
  const linkerGroupOf = new Map<string, LinkerGroup>();
  const repeatCounts = new Map<string, number>();

  // Pass 1: fillers and linkers (longest phrase wins, words are consumed so nothing is counted twice).
  for (let i = 0; i < total; ) {
    const token = tokens[i];
    if (!token) break;
    if (SOUND_FILLER.test(token.w)) {
      marks[i] = 'sound';
      bump(fillerCounts, soundKey(token.w));
      i += 1;
      continue;
    }
    if (token.w === 'like' && isFillerLike(tokens, i, tail)) {
      marks[i] = 'filler';
      bump(fillerCounts, 'like');
      fillerKinds.set('like', 'phrase');
      i += 1;
      continue;
    }
    const def = matchAt(tokens, i);
    if (def) {
      if (def.group === 'filler') {
        if (isRealFiller(def, tokens, i)) {
          for (let k = 0; k < def.words.length; k += 1) marks[i + k] = 'filler';
          bump(fillerCounts, def.phrase);
          fillerKinds.set(def.phrase, 'phrase');
          i += def.words.length;
          continue;
        }
      } else if (isRealLinker(def, tokens, i)) {
        bump(linkerCounts, def.phrase);
        linkerGroupOf.set(def.phrase, def.group);
        linkerSpans.push({ at: i, length: def.words.length, phrase: def.phrase, group: def.group });
        i += def.words.length;
        continue;
      }
    }
    i += 1;
  }

  // Pass 2: immediate repetitions of one, two or three words ("I I think", "it was it was").
  const same = (a: number, b: number, n: number) => {
    for (let k = 0; k < n; k += 1) {
      const x = tokens[a + k];
      const y = tokens[b + k];
      if (!x || !y || x.w !== y.w || marks[a + k] === 'sound' || marks[b + k] === 'sound') return false;
      if (k === 0 && endsSentence(y.gap)) return false; // "It was good. Good food ..." is not a stumble
    }
    return true;
  };
  for (let i = 0; i < total; ) {
    let matched = 0;
    for (const n of [3, 2, 1]) {
      if (i + 2 * n > total || !same(i, i + n, n)) continue;
      const first = tokens[i];
      if (!first) continue;
      if (n === 1 && (NATURAL_DOUBLES.has(first.w) || /^\d/.test(first.w))) continue;
      matched = n;
      break;
    }
    if (matched > 0) {
      const phrase = tokens
        .slice(i, i + matched)
        .map((t) => t.w)
        .join(' ');
      bump(repeatCounts, phrase);
      for (let k = 0; k < matched; k += 1) if (marks[i + k] === 'word') marks[i + k] = 'repeat';
      i += matched;
    } else i += 1;
  }

  // A stumbled linker ("but but", "I think I think") is one use plus a repetition, not two uses: the first copy is
  // highlighted as the stumble, so the counts must agree.
  const kept = linkerSpans.filter((span) => {
    if (marks[span.at] !== 'repeat') return true;
    const left = (linkerCounts.get(span.phrase) ?? 1) - 1;
    if (left > 0) linkerCounts.set(span.phrase, left);
    else {
      linkerCounts.delete(span.phrase);
      linkerGroupOf.delete(span.phrase);
    }
    return false;
  });

  return { tokens, tail, marks, linkerSpans: kept, fillerCounts, fillerKinds, linkerCounts, linkerGroupOf, repeatCounts };
}

/* ------------------------------------------------------------------ analyseSpeech */

/**
 * Measure a spoken answer from its transcript and duration.
 *
 * @param transcript what the learner said (typed, or from speech recognition; punctuation optional)
 * @param seconds    how long they spoke for; pass 0 if unknown (pace is then not judged)
 */
export function analyseSpeech(transcript: string, seconds: number): SpeechAnalysis {
  const text = typeof transcript === 'string' ? transcript : '';
  const duration = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const { tokens, marks, fillerCounts, fillerKinds, linkerCounts, linkerGroupOf, repeatCounts } = classify(text);
  const total = tokens.length;

  // Longest fluent run: words between fillers, repetitions and marked pauses.
  let longestWordRun = 0;
  let run = 0;
  tokens.forEach((token, i) => {
    if (i > 0 && PAUSE_MARK.test(token.gap)) run = 0;
    if (marks[i] === 'word') {
      run += 1;
      if (run > longestWordRun) longestWordRun = run;
    } else if (marks[i] === 'repeat') {
      run = 0; // the stumble breaks the run; the repeated copy that follows starts a new one
    } else run = 0;
  });

  // Vocabulary: everything except um / er sounds.
  const lexical = tokens.filter((_, i) => marks[i] !== 'sound').map((t) => t.w);
  const uniqueWords = new Set(lexical).size;
  const lexicalDiversity = round(mattr(lexical), 2);
  const contentCounts = new Map<string, number>();
  for (const w of lexical) if (w.length >= 3 && !STOPWORDS.has(w) && !/^\d/.test(w)) bump(contentCounts, w);
  const topWords = sorted(contentCounts)
    .filter((x) => x.count >= 2)
    .slice(0, 5);

  // Sentences.
  const punctuated = /[.!?]/.test(text.replace(ELLIPSIS, ''));
  const lastToken = tokens[total - 1];
  const sentenceCount = lastToken ? lastToken.s + 1 : 0;
  const avgSentenceLength = sentenceCount > 0 ? round(total / sentenceCount, 1) : 0;

  // Fillers.
  const fillers: FillerCount[] = sorted(fillerCounts).map(({ word, count }) => ({
    word,
    count,
    kind: fillerKinds.get(word) ?? 'sound',
  }));
  const fillerCount = fillers.reduce((sum, f) => sum + f.count, 0);
  const fillerRate = total > 0 ? round((fillerCount / total) * 100, 1) : 0;

  // Linkers, grouped.
  const linkers: LinkerUse[] = LINKER_ORDER.map((group) => ({
    group,
    label: LINKER_GROUPS[group].label,
    used: sorted(linkerCounts)
      .filter((x) => linkerGroupOf.get(x.word) === group)
      .map((x) => ({ phrase: x.word, count: x.count })),
    suggestions: LINKER_GROUPS[group].suggestions,
  }));
  const linkerVariety = linkerCounts.size;
  const formalLinkers = [...linkerCounts.keys()].filter((p) => p in FORMAL_LINKERS);

  const repeatedWords = sorted(repeatCounts);
  const repetitionCount = repeatedWords.reduce((sum, r) => sum + r.count, 0);

  const wpm = duration > 0 ? Math.round((total / duration) * 60) : 0;
  const verdict = duration > 0 ? paceVerdict(wpm) : 'good';
  const zone = duration > 0 ? paceZone(wpm) : 'comfortable';
  const reliable = total >= 20 && (duration === 0 || duration >= 10);

  const analysis: Omit<SpeechAnalysis, 'tips'> = {
    words: total,
    wpm,
    seconds: round(duration, 1),
    fillers,
    fillerCount,
    fillerRate,
    uniqueWords,
    lexicalDiversity,
    longestWordRun,
    repeatedWords,
    repetitionCount,
    sentenceCount,
    avgSentenceLength,
    punctuated,
    linkers,
    linkerVariety,
    formalLinkers,
    topWords,
    paceVerdict: verdict,
    paceZone: zone,
    reliable,
  };
  return { ...analysis, tips: buildTips(analysis, linkerCounts) };
}

/* ------------------------------------------------------------------ annotateTranscript */

export type TranscriptSegmentKind = 'text' | 'filler' | 'repeat' | 'linker';

export interface TranscriptSegment {
  /** Exactly as it appears in the transcript (spacing and punctuation kept). */
  text: string;
  kind: TranscriptSegmentKind;
  /** For `linker`: which function the linking phrase serves. */
  group?: LinkerGroup;
}

/**
 * Split a transcript into runs for highlighting: fillers ("um", ", you know,"), stumbles (the first copy of "I I")
 * and linking phrases, with plain text in between. Joining every `text` gives back the transcript unchanged, so a
 * UI can render it as a sequence of <span>s. Uses the same rules as `analyseSpeech`, so highlights and counts agree.
 *
 *   annotateTranscript('Um, I I think so.')
 *   // [{ text: 'Um', kind: 'filler' }, { text: ', ', kind: 'text' }, { text: 'I', kind: 'repeat' },
 *   //  { text: ' ', kind: 'text' }, { text: 'I think', kind: 'linker', group: 'opinion' }, { text: ' so.', kind: 'text' }]
 */
export function annotateTranscript(transcript: string): TranscriptSegment[] {
  const text = typeof transcript === 'string' ? transcript : '';
  if (text.length === 0) return [];
  const { tokens, marks, linkerSpans } = classify(text);
  const linkerAt = new Map<number, LinkerSpan>();
  for (const span of linkerSpans) linkerAt.set(span.at, span);

  const out: TranscriptSegment[] = [];
  const push = (piece: string, kind: TranscriptSegmentKind, group?: LinkerGroup) => {
    if (piece.length === 0) return;
    const last = out[out.length - 1];
    // Merge neighbours of the same kind ("um um" is one highlight), but keep separate linkers apart.
    if (last && last.kind === kind && kind !== 'linker') last.text += piece;
    else out.push(group ? { text: piece, kind, group } : { text: piece, kind });
  };

  let cursor = 0;
  for (let i = 0; i < tokens.length; ) {
    const token = tokens[i];
    if (!token) break;
    const linker = linkerAt.get(i);
    if (linker && marks[i] !== 'repeat') {
      const lastWord = tokens[i + linker.length - 1] ?? token;
      push(text.slice(cursor, token.start), 'text');
      push(text.slice(token.start, lastWord.end), 'linker', linker.group);
      cursor = lastWord.end;
      i += linker.length;
      continue;
    }
    const mark = marks[i] ?? 'word';
    const kind: TranscriptSegmentKind = mark === 'sound' || mark === 'filler' ? 'filler' : mark === 'repeat' ? 'repeat' : 'text';
    if (kind === 'text') {
      i += 1;
      continue; // plain words are swept up with the gap before the next highlight
    }
    // A multi-word filler ("you know") is one highlight, gap included.
    const previous = tokens[i - 1];
    const joined = previous !== undefined && (marks[i - 1] ?? 'word') === mark && previous.end === cursor;
    push(text.slice(cursor, token.start), joined ? kind : 'text');
    push(text.slice(token.start, token.end), kind);
    cursor = token.end;
    i += 1;
  }
  push(text.slice(cursor), 'text');
  return out;
}

/* ------------------------------------------------------------------ tips */

function buildTips(a: Omit<SpeechAnalysis, 'tips'>, linkerCounts: ReadonlyMap<string, number>): string[] {
  if (a.words === 0) {
    return [
      'No words came through this time. Check your microphone is on, then have another go.',
      'Aim to speak for at least 20 seconds so there is enough to measure.',
    ];
  }

  const fixes: string[] = [];
  const praise: string[] = [];
  const timed = a.seconds > 0;

  if (a.words < 20) {
    fixes.push('That was a short answer. Add a reason and an example so you have more to say.');
  }

  // Pace (only when we know the duration and have enough words to trust it).
  if (timed && a.words >= 10) {
    if (a.paceVerdict === 'too slow') {
      fixes.push(
        a.wpm < PACE.slow
          ? `Your pace was about ${a.wpm} words a minute. Aim for ${PACE.min} to ${PACE.max} by saying whole phrases in one breath rather than word by word.`
          : `About ${a.wpm} words a minute is a little careful. Nudge it towards ${PACE.min} to ${PACE.max} by linking your ideas with fewer stops.`,
      );
    } else if (a.paceVerdict === 'too fast') {
      fixes.push(
        `About ${a.wpm} words a minute is quick. Slow down a touch and pause at the end of each idea so every word lands clearly.`,
      );
    } else if (a.reliable) {
      praise.push(`Lovely pace: about ${a.wpm} words a minute sits right in the natural ${PACE.min} to ${PACE.max} range.`);
    }
  }

  // Fillers. One over-used filler above ~3 per 100 words is worth a mention (speaking.md 8.2).
  const sounds = a.fillers.filter((f) => f.kind === 'sound');
  const soundCount = sounds.reduce((sum, f) => sum + f.count, 0);
  const topPhrase = a.fillers.find((f) => f.kind === 'phrase');
  const per100 = (count: number) => (count / a.words) * 100;
  if (soundCount >= 3 && per100(soundCount) > 4) {
    const top = sounds[0];
    fixes.push(
      `You said "${top ? top.word : 'um'}" ${soundCount} times. Try a quiet breath instead, or buy time with "Let me think" or "That's a good question".`,
    );
  } else if (topPhrase && topPhrase.count >= 3 && per100(topPhrase.count) > 3) {
    fixes.push(
      `"${topPhrase.word}" came up ${topPhrase.count} times. Swap a few for a short pause and you will sound more confident.`,
    );
  } else if (a.reliable && a.fillerRate <= 3) {
    praise.push(
      a.fillerCount === 0
        ? 'No fillers at all: that sounds calm and confident.'
        : 'Hardly any fillers: that sounds calm and confident.',
    );
  }

  // Stumbles.
  if (a.repetitionCount >= 2 && per100(a.repetitionCount) >= 1.5) {
    fixes.push(
      `A few words were said twice in a row (${quote(a.repeatedWords.map((r) => `${r.word} ${r.word}`))}). Take half a second to plan the sentence, then say it once.`,
    );
  }

  // Linking.
  const used = [...linkerCounts.keys()];
  const formal = a.formalLinkers[0];
  if (formal) {
    fixes.push(
      `"${formal}" sounds like an essay. In conversation, try "${FORMAL_LINKERS[formal] ?? 'also'}" instead.`,
    );
  } else if (a.words >= 40 && a.linkerVariety < 3) {
    fixes.push(
      a.linkerVariety === 0
        ? 'Link your ideas so they flow. Try "for instance" for an example and "that\'s why" for a result.'
        : `You used ${a.linkerVariety === 1 ? 'one linking phrase' : `${a.linkerVariety} linking phrases`} (${quote(used)}). Add a couple more, such as "for instance" or "on top of that".`,
    );
  } else if (a.words >= 40 && used.every((p) => BASIC_LINKERS.has(p))) {
    const overused = [...linkerCounts.entries()].sort((x, y) => y[1] - x[1])[0];
    fixes.push(
      `Your linking words were all everyday ones${overused ? ` ("${overused[0]}" ${overused[1]} times)` : ''}. Try "having said that" for a contrast or "as a result" for a consequence.`,
    );
  } else if (a.linkerVariety >= 4) {
    praise.push(`Nice linking: you used ${a.linkerVariety} different linking phrases, which makes your ideas easy to follow.`);
  }

  // Vocabulary range.
  const top = a.topWords[0];
  if (a.words >= 40 && top && top.count >= 4 && per100(top.count) >= 3.5) {
    fixes.push(`You used "${top.word}" ${top.count} times. Try a synonym or describe it another way to show more range.`);
  } else if (a.words >= MATTR_WINDOW && a.lexicalDiversity < 0.55) {
    fixes.push('Several words came round again and again. Try rephrasing an idea in different words instead of repeating it.');
  } else if (a.words >= MATTR_WINDOW && a.lexicalDiversity >= 0.72) {
    praise.push('Good range of vocabulary: you rarely leaned on the same words.');
  }

  // Sentence length (only when the transcript has real punctuation).
  if (a.punctuated && a.sentenceCount >= 3 && a.avgSentenceLength < 8) {
    fixes.push('Your sentences are quite short. Join two ideas with "because", "although" or "which" to show more range.');
  }

  // Up to three things to work on, topped up with praise so there is always something encouraging to read.
  const tips = fixes.slice(0, 3);
  for (const line of praise) {
    if (tips.length >= (fixes.length >= 2 ? 2 : 3)) break;
    tips.push(line);
  }
  if (tips.length < 2) {
    tips.push(
      timed
        ? 'Record the same answer again and see if you can beat your own numbers.'
        : 'Time yourself next round so we can check your pace as well.',
    );
  }
  if (tips.length < 2) tips.push('Try adding one more detail or example next time to stretch your answer.');
  return tips.slice(0, 4);
}

/* ------------------------------------------------------------------ timings */

export type SpeakingPart = 1 | 2 | 3;
export type TimingVerdict = 'too short' | 'a bit short' | 'on target' | 'too long';

interface TimingTarget {
  /** Below this the answer is too short to assess. */
  floor: number;
  /** Start of the target zone. */
  min: number;
  /** End of the target zone. */
  max: number;
  /** Beyond this the examiner would have moved on. */
  ceiling: number;
}

/**
 * Answer-length targets in seconds (docs/research/speaking.md section 1.2).
 * Part 1: about 10-25 s an answer. Part 2: speak for 1-2 minutes, the examiner stops you at about 2 minutes, and
 * 90-120 s is the zone to aim for (section 8.2). Part 3: about 30-60 s an answer.
 */
export const TIMING_TARGETS: Readonly<Record<SpeakingPart, TimingTarget>> = {
  1: { floor: 5, min: 10, max: 25, ceiling: 30 },
  2: { floor: 60, min: 90, max: 120, ceiling: 125 },
  3: { floor: 15, min: 30, max: 60, ceiling: 70 },
};

export interface TimingScore {
  part: SpeakingPart;
  seconds: number;
  verdict: TimingVerdict;
  /** Target zone in seconds. */
  target: { min: number; max: number };
  /** Reached the minimum useful length. For Part 2 this is the official one minute. */
  metMinimum: boolean;
  /** 0..1 progress towards the end of the target zone, for a ring or bar. */
  ratio: number;
  /** Seconds still needed to reach the target zone (0 once inside it). */
  shortBy: number;
  message: string;
}

const clock = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Judge how long the learner spoke. Defaults to Part 2 (the long turn): did they speak for one to two minutes?
 */
export function scoreTimings(seconds: number, requested: SpeakingPart = 2): TimingScore {
  // Callers may pass a part parsed from a route or saved data: anything unexpected is treated as the long turn.
  const part: SpeakingPart = requested === 1 || requested === 3 ? requested : 2;
  const t = TIMING_TARGETS[part];
  const s = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  let verdict: TimingVerdict;
  if (s < t.floor) verdict = 'too short';
  else if (s < t.min) verdict = 'a bit short';
  else if (s <= t.ceiling) verdict = 'on target';
  else verdict = 'too long';

  let message: string;
  if (part === 2) {
    if (verdict === 'too short') {
      message =
        s < 1
          ? 'Nothing recorded yet. Aim to keep talking for between one and two minutes.'
          : `You spoke for ${clock(s)}. The long turn needs at least a minute, so add a story detail and say how you felt.`;
    } else if (verdict === 'a bit short') {
      message = `You spoke for ${clock(s)}, past the one-minute minimum. Keep going towards two minutes: describe a specific moment or a future plan.`;
    } else if (verdict === 'on target') {
      message = `You spoke for ${clock(s)}: right in the zone for the long turn. Well paced.`;
    } else {
      message = `You spoke for ${clock(s)}. In the test the examiner stops you at about two minutes, which is normal, so practise landing your ending by then.`;
    }
  } else if (part === 1) {
    if (verdict === 'too short') message = 'Very brief. Give your answer, then add a reason or a small detail.';
    else if (verdict === 'a bit short') message = 'Nearly there. One more sentence with a reason or an example would round it off.';
    else if (verdict === 'on target') message = 'A good length for Part 1: two or three sentences is the sweet spot.';
    else message = 'A little long for Part 1. Keep it to two or three sentences and save the detail for Parts 2 and 3.';
  } else {
    if (verdict === 'too short') message = 'Too brief for Part 3. Give your view, explain it, then add an example.';
    else if (verdict === 'a bit short') message = 'Getting there. Add an example or the other side of the argument to develop it.';
    else if (verdict === 'on target') message = 'A well developed Part 3 answer: a view, a reason and an example.';
    else message = 'Plenty of ideas. In the test, finish your point within about a minute so the examiner can ask more.';
  }

  return {
    part,
    seconds: round(s, 1),
    verdict,
    target: { min: t.min, max: t.max },
    metMinimum: part === 2 ? s >= t.floor : s >= t.min,
    ratio: Math.max(0, Math.min(1, s / t.max)),
    shortBy: Math.max(0, Math.ceil(t.min - s)),
    message,
  };
}

/* ------------------------------------------------------------------ audio-only activity */

export type ActivityVerdict = 'no speech' | 'very hesitant' | 'hesitant' | 'flowing';

export interface ActivityStats {
  /** From the first to the last moment of speech (leading and trailing silence trimmed). */
  totalSeconds: number;
  speakingSeconds: number;
  /** Speaking time divided by total time, 0..1. */
  phonationRatio: number;
  /** Silences of 250 ms or more inside the answer. */
  pauses: number;
  pausesPerMinute: number;
  /** Pauses longer than one second: usually searching for words. */
  longPauses: number;
  longestPause: number;
  verdict: ActivityVerdict;
}

/** Minimum silence that counts as a pause (speaking.md 8.2, after De Jong and Bosker 2013). */
export const MIN_PAUSE_MS = 250;

const EMPTY_ACTIVITY: ActivityStats = {
  totalSeconds: 0,
  speakingSeconds: 0,
  phonationRatio: 0,
  pauses: 0,
  pausesPerMinute: 0,
  longPauses: 0,
  longestPause: 0,
  verdict: 'no speech',
};

/**
 * Pause statistics from microphone levels alone, so they work offline with no transcript (speaking.md 10.2).
 *
 * @param levels     input level samples, 0..1, evenly spaced
 * @param intervalMs time between samples
 */
export function analyseActivity(levels: readonly number[], intervalMs: number): ActivityStats {
  const n = levels.length;
  if (n === 0 || !(intervalMs > 0)) return { ...EMPTY_ACTIVITY };

  // Adaptive threshold: a little above the room's noise floor, relative to the loudest speech. A very fluent
  // speaker may be talking more than 95% of the time, so the floor estimate is capped well below the speech level
  // (otherwise their own voice would be taken for room noise).
  const ordered = [...levels].sort((x, y) => x - y);
  const at = (q: number) => ordered[Math.min(n - 1, Math.max(0, Math.floor(q * (n - 1))))] ?? 0;
  const peak = at(0.95);
  const floor = Math.min(at(0.05), peak * 0.25);
  if (peak < 0.02 || peak - floor < 0.015) return { ...EMPTY_ACTIVITY };
  const threshold = Math.max(0.015, floor + (peak - floor) * 0.18);

  const voiced = levels.map((level) => level >= threshold);
  const first = voiced.indexOf(true);
  const last = voiced.lastIndexOf(true);
  if (first < 0) return { ...EMPTY_ACTIVITY };

  const minPauseSamples = Math.max(1, Math.ceil(MIN_PAUSE_MS / intervalMs));
  let speakingSamples = 0;
  let pauses = 0;
  let longPauses = 0;
  let longestSamples = 0;
  let silent = 0;
  const closeSilence = () => {
    if (silent >= minPauseSamples) {
      pauses += 1;
      if (silent * intervalMs > 1000) longPauses += 1;
      if (silent > longestSamples) longestSamples = silent;
    } else speakingSamples += silent; // a gap this short is a stop consonant, not a pause
    silent = 0;
  };
  for (let i = first; i <= last; i += 1) {
    if (voiced[i]) {
      if (silent > 0) closeSilence();
      speakingSamples += 1;
    } else silent += 1;
  }

  const totalSeconds = ((last - first + 1) * intervalMs) / 1000;
  const speakingSeconds = (speakingSamples * intervalMs) / 1000;
  const phonationRatio = totalSeconds > 0 ? speakingSeconds / totalSeconds : 0;
  // speaking.md 8.2: under 50% very hesitant, 50-65% hesitant, above that flowing.
  const verdict: ActivityVerdict = phonationRatio < 0.5 ? 'very hesitant' : phonationRatio < 0.65 ? 'hesitant' : 'flowing';
  return {
    totalSeconds: round(totalSeconds, 1),
    speakingSeconds: round(speakingSeconds, 1),
    phonationRatio: round(phonationRatio, 2),
    pauses,
    pausesPerMinute: totalSeconds > 0 ? round((pauses / totalSeconds) * 60, 1) : 0,
    longPauses,
    longestPause: round((longestSamples * intervalMs) / 1000, 1),
    verdict,
  };
}
