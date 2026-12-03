/**
 * Find a vocabulary term (or an inflected form of it) inside its example sentence, so a generator can blank it.
 * Over-generating candidate forms is harmless: a form only counts when it really appears in the sentence.
 *
 *   findTerm('identify', 'verb', 'The report identifies three reasons ...')  -> { index: 11, text: 'identifies' }
 *   findTerm('make someone's day', 'idiom', '... it really made my day.')   -> { text: 'made my day' }
 */
import type { VocabItem } from '@/content';

type Pos = VocabItem['pos'];

/** Common irregular verbs (past simple and past participle forms). Prefixed verbs (undertake, withdraw) reuse them. */
const IRREGULAR: Record<string, readonly string[]> = {
  be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
  have: ['has', 'had', 'having'],
  do: ['does', 'did', 'done', 'doing'],
  go: ['goes', 'went', 'gone', 'going'],
  arise: ['arose', 'arisen'], bear: ['bore', 'borne', 'born'], become: ['became'], begin: ['began', 'begun'],
  bend: ['bent'], bind: ['bound'], bite: ['bit', 'bitten'], break: ['broke', 'broken'], bring: ['brought'],
  build: ['built'], burn: ['burnt'], buy: ['bought'], catch: ['caught'], choose: ['chose', 'chosen'], come: ['came'],
  deal: ['dealt'], draw: ['drew', 'drawn'], drink: ['drank', 'drunk'], drive: ['drove', 'driven'], eat: ['ate', 'eaten'],
  fall: ['fell', 'fallen'], feed: ['fed'], feel: ['felt'], fight: ['fought'], find: ['found'], fly: ['flew', 'flown', 'flies'],
  forbid: ['forbade', 'forbidden'], forget: ['forgot', 'forgotten'], forgive: ['forgave', 'forgiven'], freeze: ['froze', 'frozen'],
  get: ['got', 'gotten'], give: ['gave', 'given'], grow: ['grew', 'grown'], hang: ['hung'], hear: ['heard'],
  hide: ['hid', 'hidden'], hold: ['held'], keep: ['kept'], know: ['knew', 'known'], lay: ['laid'], lead: ['led'],
  lean: ['leant'], learn: ['learnt'], leave: ['left'], lend: ['lent'], lie: ['lay', 'lain', 'lying'], light: ['lit'],
  lose: ['lost'], make: ['made'], mean: ['meant'], meet: ['met'], pay: ['paid'], prove: ['proven'], ride: ['rode', 'ridden'],
  ring: ['rang', 'rung'], rise: ['rose', 'risen'], run: ['ran'], say: ['said'], see: ['saw', 'seen'], seek: ['sought'],
  sell: ['sold'], send: ['sent'], shake: ['shook', 'shaken'], shine: ['shone'], shoot: ['shot'], show: ['shown'],
  shrink: ['shrank', 'shrunk'], sing: ['sang', 'sung'], sink: ['sank', 'sunk'], sit: ['sat'], sleep: ['slept'],
  slide: ['slid'], speak: ['spoke', 'spoken'], spend: ['spent'], spin: ['spun'], spring: ['sprang', 'sprung'],
  stand: ['stood'], steal: ['stole', 'stolen'], stick: ['stuck'], strike: ['struck'], swear: ['swore', 'sworn'],
  sweep: ['swept'], swim: ['swam', 'swum'], take: ['took', 'taken'], teach: ['taught'], tear: ['tore', 'torn'],
  tell: ['told'], think: ['thought'], throw: ['threw', 'thrown'], wake: ['woke', 'woken'], wear: ['wore', 'worn'],
  win: ['won'], wind: ['wound'], write: ['wrote', 'written'],
};
const VERB_PREFIXES = ['under', 'over', 'with', 'mis', 'out', 'fore', 'up', 're'];

const IRREGULAR_NOUNS: Record<string, readonly string[]> = {
  person: ['people', 'persons'], child: ['children'], man: ['men'], woman: ['women'], foot: ['feet'], tooth: ['teeth'],
  mouse: ['mice'], goose: ['geese'], ox: ['oxen'],
};

const VOWEL = 'aeiou';
const isConsonant = (c: string | undefined) => c !== undefined && /[a-z]/.test(c) && !VOWEL.includes(c);

/** Base, -s, -ed, -ing forms (with the usual spelling rules) plus irregular forms. */
export function verbForms(word: string): string[] {
  const w = word.toLowerCase();
  const out = new Set<string>([w]);
  const last = w.slice(-1);
  const beforeLast = w.slice(-2, -1);
  const consonantY = last === 'y' && isConsonant(beforeLast);
  out.add(/(?:s|x|z|ch|sh|o)$/.test(w) ? `${w}es` : consonantY ? `${w.slice(0, -1)}ies` : `${w}s`);
  out.add(last === 'e' ? `${w}d` : consonantY ? `${w.slice(0, -1)}ied` : `${w}ed`);
  if (w.endsWith('ie')) out.add(`${w.slice(0, -2)}ying`);
  else if (last === 'e' && !w.endsWith('ee')) out.add(`${w.slice(0, -1)}ing`);
  else out.add(`${w}ing`);
  // Short final syllable doubles its consonant (stop, plan, commit, occur); British English also doubles -l (travel).
  if (/[^aeiou][aeiou][bdgklmnprt]$/.test(w) || /[aeiou]l$/.test(w)) out.add(`${w}${last}ed`).add(`${w}${last}ing`);
  if (w.endsWith('ic')) out.add(`${w}ked`).add(`${w}king`);
  for (const f of IRREGULAR[w] ?? []) out.add(f);
  for (const p of VERB_PREFIXES) {
    const base = w.startsWith(p) ? w.slice(p.length) : '';
    for (const f of (base.length > 1 ? IRREGULAR[base] : undefined) ?? []) out.add(`${p}${f}`);
  }
  return [...out];
}

/** Singular, plural (regular and Latin/Greek patterns) and possessive forms. */
export function nounForms(word: string): string[] {
  const w = word.toLowerCase();
  const out = new Set<string>([w]);
  const consonantY = w.endsWith('y') && isConsonant(w.slice(-2, -1));
  out.add(/(?:s|x|z|ch|sh)$/.test(w) ? `${w}es` : consonantY ? `${w.slice(0, -1)}ies` : `${w}s`);
  if (w.endsWith('o')) out.add(`${w}es`);
  if (w.endsWith('fe')) out.add(`${w.slice(0, -2)}ves`);
  else if (w.endsWith('f')) out.add(`${w.slice(0, -1)}ves`);
  if (w.endsWith('is')) out.add(`${w.slice(0, -2)}es`);
  if (w.endsWith('on') || w.endsWith('um')) out.add(`${w.slice(0, -2)}a`);
  if (w.endsWith('us')) out.add(`${w.slice(0, -2)}i`);
  for (const [sing, plurals] of Object.entries(IRREGULAR_NOUNS)) {
    if (w === sing || (w.endsWith(sing) && w.length > sing.length + 2)) for (const p of plurals) out.add(`${w.slice(0, -sing.length)}${p}`);
  }
  for (const f of [...out]) out.add(f.endsWith('s') ? `${f}'` : `${f}'s`);
  return [...out];
}

/** Base, comparative and superlative forms. */
export function adjectiveForms(word: string): string[] {
  const w = word.toLowerCase();
  const out = new Set<string>([w]);
  if (w.endsWith('e')) out.add(`${w}r`).add(`${w}st`);
  else if (w.endsWith('y') && isConsonant(w.slice(-2, -1))) out.add(`${w.slice(0, -1)}ier`).add(`${w.slice(0, -1)}iest`);
  else if (/^[^aeiou]*[aeiou][bdgmnpt]$/.test(w)) out.add(`${w}${w.slice(-1)}er`).add(`${w}${w.slice(-1)}est`);
  else out.add(`${w}er`).add(`${w}est`);
  return [...out];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const alt = (forms: readonly string[]) => `(?:${[...forms].sort((a, b) => b.length - a.length).map(escape).join('|')})`;

const POSSESSIVE = '(?:my|your|his|her|its|our|their|one\'s)';
/** Placeholder words in dictionary-style terms ("make someone's day", "take sth for granted"). */
const PLACEHOLDERS: Record<string, string> = {
  your: POSSESSIVE,
  "one's": POSSESSIVE,
  "someone's": `(?:${POSSESSIVE.slice(3, -1)}|[\\p{L}-]+'s)`,
  "somebody's": `(?:${POSSESSIVE.slice(3, -1)}|[\\p{L}-]+'s)`,
  someone: '(?:me|you|him|her|it|us|them|[\\p{L}-]+)',
  somebody: '(?:me|you|him|her|it|us|them|[\\p{L}-]+)',
  sb: '(?:me|you|him|her|it|us|them|[\\p{L}-]+)',
  something: "(?:[\\p{L}\\p{N}'-]+(?:\\s+[\\p{L}\\p{N}'-]+){0,5}?)",
  sth: "(?:[\\p{L}\\p{N}'-]+(?:\\s+[\\p{L}\\p{N}'-]+){0,5}?)",
  yourself: '(?:myself|yourself|himself|herself|itself|ourselves|yourselves|themselves|oneself)',
  oneself: '(?:myself|yourself|himself|herself|itself|ourselves|yourselves|themselves|oneself)',
};
const OBJECT = '(?:\\s+(?:it|them|him|her|me|us|you|this|that|these|those))?';

/** Which word of a multi-word term inflects, and how. */
function headRules(pos: Pos, count: number): { first?: 'verb'; last?: 'noun' | 'adjective' } {
  switch (pos) {
    case 'verb':
    case 'phrasal verb':
    case 'idiom':
      return { first: 'verb' };
    case 'noun':
      return { last: 'noun' };
    case 'adjective':
      return { last: 'adjective' };
    case 'phrase':
    case 'collocation':
      return count > 1 ? { first: 'verb', last: 'noun' } : { last: 'noun' };
    default:
      return {};
  }
}

/** A regular expression that matches the term, with inflected and placeholder words, inside a sentence. */
export function termPattern(term: string, pos: Pos): RegExp {
  const parts = term.trim().toLowerCase().split(/\s+/);
  const rules = headRules(pos, parts.length);
  const pieces = parts.map((word, i) => {
    const placeholder = PLACEHOLDERS[word];
    if (placeholder) return placeholder;
    const forms = new Set<string>([word]);
    if (i === 0 && rules.first === 'verb') for (const f of verbForms(word)) forms.add(f);
    if (i === parts.length - 1 && rules.last === 'noun') for (const f of nounForms(word)) forms.add(f);
    if (i === parts.length - 1 && rules.last === 'adjective') for (const f of adjectiveForms(word)) forms.add(f);
    // Hyphenated or spaced spellings of a compound ("single-parent") both count.
    return alt([...forms]).replace(/-/g, '[-\\s]');
  });
  let body = pieces[0] ?? '';
  for (let i = 1; i < pieces.length; i += 1) {
    // A separable phrasal verb may take a pronoun object in the middle: "do them up".
    body += `${i === 1 && pos === 'phrasal verb' ? OBJECT : ''}[\\s-]+${pieces[i]}`;
  }
  return new RegExp(`(?<![\\p{L}\\p{N}'-])${body}(?![\\p{L}\\p{N}-])`, 'iu');
}

export interface TermMatch {
  index: number;
  text: string;
}

/** Where the term (or an inflected form) appears in the sentence, or null. */
export function findTerm(term: string, pos: Pos, sentence: string): TermMatch | null {
  if (!term.trim() || !sentence.trim()) return null;
  let re: RegExp;
  try {
    re = termPattern(term, pos);
  } catch {
    return null;
  }
  const m = re.exec(sentence);
  return m ? { index: m.index, text: m[0] } : null;
}

/** The sentence with the term blanked as "____", the form that was blanked, or null when the term is not there. */
export function blankTerm(term: string, pos: Pos, sentence: string): { prompt: string; answer: string } | null {
  if (/_{2,}/.test(sentence)) return null;
  const hit = findTerm(term, pos, sentence);
  if (!hit) return null;
  return { prompt: `${sentence.slice(0, hit.index)}____${sentence.slice(hit.index + hit.text.length)}`, answer: hit.text };
}

/**
 * A definition short enough for a match tile or an option card: cut at the first clause break after ~35
 * characters, else at a word boundary with an ellipsis. Short definitions come back unchanged.
 */
export function shortDefinition(definition: string, max = 90): string {
  const d = definition.trim().replace(/[.;:,]$/, '');
  if (d.length <= max) return d;
  const re = /[,;:(–—]|\s-\s/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(d)) !== null) {
    if (m.index >= 35 && m.index <= max) return d.slice(0, m.index).trim();
    if (m.index > max) break;
  }
  const cut = d.lastIndexOf(' ', max - 1);
  return `${d.slice(0, cut > 30 ? cut : max - 1).replace(/[\s,;:]+$/, '')}…`;
}
