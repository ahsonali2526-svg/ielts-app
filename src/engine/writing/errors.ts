/**
 * findLanguageErrors: a rule-based, offline checker for the grammar and word-choice slips that IELTS learners make
 * most often ("discuss about", "more easier", "people is", "since five years" ...). Each hit marks the wrong words,
 * gives the corrected wording and a one-line reason in plain British English.
 *
 * Precision comes first: a false correction on a correct sentence costs more trust than a missed slip. Every rule is
 * tested against every model answer in the content bank (none may fire) and against the corrected sentences of the
 * grammar "common mistakes" packs. When a pattern cannot be made safe, it is left out.
 *
 * Rules are data: a regular expression (the named group `x`, when present, is the part to mark), the replacement
 * for that part, a reason and a criterion. Optional guards look at the words before the match. Add a rule with a hit
 * and a near miss in `__tests__/errors.test.ts`.
 */
import { UNCOUNTABLE_PLURALS } from './lexicon';
import { paragraphSpans, stripQuotations } from './text';

export type LanguageCriterion = 'grammar' | 'lexical';

export interface LanguageError {
  /** Rule id, e.g. "discuss-about". */
  id: string;
  /** Offsets of the marked words in the text that was checked (end exclusive). */
  start: number;
  end: number;
  /** The marked words, as written. */
  found: string;
  /** What to write instead of the marked words. */
  fix: string;
  /** One short sentence saying why. */
  reason: string;
  criterion: LanguageCriterion;
  /**
   * The sentence the slip is in (in a long unpunctuated transcript, the words around it): its offsets, its text as
   * written, and whether it was clipped from a longer sentence on either side.
   */
  sentence: LanguageErrorSentence;
}

export interface LanguageErrorSentence {
  start: number;
  end: number;
  text: string;
  clippedStart: boolean;
  clippedEnd: boolean;
}

export interface LanguageErrorOptions {
  /**
   * A phone transcript: skip rules that depend on spelling, punctuation or capitals (a transcript has no reliable
   * ones) and rules about written register. Default false.
   */
  spoken?: boolean;
  /** An informal letter to a friend: skip rules about formal register ("till now"). Default false. */
  informal?: boolean;
  /**
   * Include uncountable plurals ("informations"). `analyzeWriting` reports those itself (`wordForms`), so they are
   * left out of written checks by default and included for speech.
   */
  wordForms?: boolean;
}

export interface SentenceGroup {
  start: number;
  end: number;
  /** The sentence as written. */
  text: string;
  /** The sentence is a window inside a longer one (shown with an ellipsis). */
  clippedStart: boolean;
  clippedEnd: boolean;
  errors: LanguageError[];
}

/* ------------------------------------------------------------------ rule shape */

interface Context {
  /** The sentence text before the match, with quotations blanked. */
  before: string;
  /** The text before the sentence (its last few characters). */
  previous: string;
  /** The whole match and its groups. */
  m: RegExpExecArray;
}

interface Rule {
  id: string;
  /** Compiled with the `g` and `d` flags added; keep `i` unless the case matters. */
  re: RegExp;
  /** Replacement for the marked part (group `x`, else the whole match). `$x`-style tokens are not expanded. */
  fix: string | ((m: RegExpExecArray, marked: string) => string);
  reason: string | ((m: RegExpExecArray, marked: string) => string);
  criterion: LanguageCriterion;
  /** Only meaningful in writing (spelling, capitals, punctuation): skipped for transcripts. */
  written?: boolean;
  /** About formal register: skipped for transcripts and informal letters. */
  formal?: boolean;
  /** Reported by the analyser's own word-form check: only with `wordForms`. */
  wordForm?: boolean;
  /** Extra condition; return false to skip the match. */
  when?: (c: Context) => boolean;
}

/* ------------------------------------------------------------------ word lists */

const alt = (words: readonly string[]) => words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

/** Common countable nouns, singular, that are rarely used as verbs in learner essays. */
const COUNT_NOUNS = [
  'thing', 'problem', 'reason', 'way', 'issue', 'city', 'country', 'person', 'factor', 'advantage', 'disadvantage',
  'drawback', 'example', 'solution', 'friend', 'method', 'aspect', 'idea', 'memory', 'moment', 'skill', 'job', 'subject',
  'sport', 'student', 'teacher', 'child', 'parent', 'day', 'year', 'decision', 'goal', 'area', 'festival', 'holiday',
  'hobby', 'activity', 'habit', 'invention', 'tradition', 'opportunity', 'difference', 'rule', 'law', 'policy',
  'company', 'industry', 'university', 'family', 'member', 'colleague', 'relative', 'cousin', 'brother', 'sister',
  'neighbour', 'website', 'app', 'game', 'song', 'restaurant', 'museum', 'mistake', 'achievement', 'challenge',
  'disease', 'species', 'tourist', 'employee', 'worker', 'citizen', 'region', 'village', 'town', 'building',
] as const;

const IRREGULAR_PLURALS: Readonly<Record<string, string>> = { child: 'children', person: 'people', species: 'species', man: 'men', woman: 'women' };

export function pluralise(noun: string): string {
  const lower = noun.toLowerCase();
  if (IRREGULAR_PLURALS[lower]) return IRREGULAR_PLURALS[lower] as string;
  if (/[^aeiou]y$/.test(lower)) return `${noun.slice(0, -1)}ies`;
  if (/(?:s|x|z|ch|sh)$/.test(lower)) return `${noun}es`;
  return `${noun}s`;
}

const PLURAL_NOUNS = [
  'students', 'children', 'countries', 'cities', 'problems', 'reasons', 'things', 'places', 'citizens', 'individuals',
  'employees', 'workers', 'parents', 'teachers', 'members', 'families', 'schools', 'companies', 'issues', 'factors',
  'jobs', 'subjects', 'friends', 'users', 'persons', 'tourists', 'adults', 'teenagers',
] as const;
const SINGULAR_OF: Readonly<Record<string, string>> = { children: 'child', countries: 'country', cities: 'city', families: 'family', companies: 'company', persons: 'person' };
const singular = (plural: string) => SINGULAR_OF[plural.toLowerCase()] ?? plural.replace(/s$/i, '');

/** Base form and -ing form of common verbs, for "look forward to hear", "used to going", "enjoy to read" ... */
const VERB_FORMS: readonly (readonly [string, string])[] = [
  ['go', 'going'], ['visit', 'visiting'], ['take', 'taking'], ['use', 'using'], ['buy', 'buying'], ['learn', 'learning'],
  ['study', 'studying'], ['read', 'reading'], ['watch', 'watching'], ['play', 'playing'], ['travel', 'travelling'],
  ['live', 'living'], ['work', 'working'], ['eat', 'eating'], ['spend', 'spending'], ['try', 'trying'], ['stay', 'staying'],
  ['make', 'making'], ['do', 'doing'], ['get', 'getting'], ['have', 'having'], ['see', 'seeing'], ['meet', 'meeting'],
  ['start', 'starting'], ['stop', 'stopping'], ['leave', 'leaving'], ['walk', 'walking'], ['drive', 'driving'],
  ['cycle', 'cycling'], ['swim', 'swimming'], ['cook', 'cooking'], ['talk', 'talking'], ['speak', 'speaking'],
  ['write', 'writing'], ['listen', 'listening'], ['help', 'helping'], ['pay', 'paying'], ['save', 'saving'],
  ['change', 'changing'], ['move', 'moving'], ['find', 'finding'], ['wait', 'waiting'], ['ask', 'asking'],
  ['call', 'calling'], ['bring', 'bringing'], ['join', 'joining'], ['give', 'giving'], ['hear', 'hearing'],
  ['receive', 'receiving'], ['run', 'running'], ['sleep', 'sleeping'], ['wake', 'waking'], ['wear', 'wearing'],
  ['come', 'coming'], ['sit', 'sitting'], ['ride', 'riding'], ['drink', 'drinking'], ['shop', 'shopping'],
  ['explore', 'exploring'], ['discuss', 'discussing'], ['attend', 'attending'], ['welcome', 'welcoming'],
  ['spend', 'spending'], ['share', 'sharing'], ['plan', 'planning'], ['practise', 'practising'], ['improve', 'improving'],
  ['earn', 'earning'], ['teach', 'teaching'], ['grow', 'growing'], ['build', 'building'], ['open', 'opening'],
  ['book', 'booking'], ['rent', 'renting'], ['fly', 'flying'], ['sing', 'singing'], ['dance', 'dancing'],
  ['finish', 'finishing'], ['look', 'looking'], ['go', 'going'],
];
const ING_OF = new Map(VERB_FORMS.map(([base, ing]) => [base, ing]));
const BASE_OF = new Map(VERB_FORMS.map(([base, ing]) => [ing, base]));
const BASE_VERBS = alt([...ING_OF.keys()]);
const ING_VERBS = alt([...BASE_OF.keys()]);
const ing = (base: string) => ING_OF.get(base.toLowerCase()) ?? `${base}ing`;
const baseOf = (form: string) => BASE_OF.get(form.toLowerCase()) ?? form;

/** Verbs whose present third-person form is wanted after he / she / it (none has a past tense spelled the same). */
const THIRD_PERSON: Readonly<Record<string, string>> = {
  live: 'lives', work: 'works', study: 'studies', want: 'wants', need: 'needs', like: 'likes', love: 'loves',
  go: 'goes', have: 'has', do: 'does', think: 'thinks', say: 'says', know: 'knows', make: 'makes', take: 'takes',
  play: 'plays', watch: 'watches', seem: 'seems', look: 'looks', mean: 'means', try: 'tries', get: 'gets',
  give: 'gives', believe: 'believes', feel: 'feels', enjoy: 'enjoys', prefer: 'prefers', teach: 'teaches',
  speak: 'speaks', agree: 'agrees', provide: 'provides', allow: 'allows', include: 'includes', earn: 'earns',
};
const THIRD_BASE = alt(Object.keys(THIRD_PERSON));

/** Plural-subject verbs written with -s ("people thinks"). */
const VERB_S = alt([
  'thinks', 'says', 'wants', 'likes', 'needs', 'believes', 'feels', 'knows', 'lives', 'works', 'has', 'is', 'was',
  'does', "doesn't", 'doesn’t', 'prefers', 'spends', 'uses', 'tends', 'seems', 'loves', 'hates', 'enjoys', 'goes',
  'gets', 'makes', 'takes', 'buys', 'travels', 'chooses', 'understands', 'agrees', 'argues', 'claims', 'expects',
  'hopes', 'tries', 'wishes', 'plays', 'watches', 'earns', 'eats', 'studies', 'complains', 'spends',
]);
const unS = (verb: string): string => {
  const v = verb.toLowerCase().replace('’', "'");
  const map: Record<string, string> = { has: 'have', is: 'are', was: 'were', does: 'do', "doesn't": "don't", goes: 'go' };
  if (map[v]) return map[v] as string;
  if (/[^aeiou]ies$/.test(v)) return v.replace(/ies$/, 'y');
  if (/(?:ches|shes|sses|xes)$/.test(v)) return v.slice(0, -2);
  return v.replace(/s$/, '');
};

const PLURAL_SUBJECTS = 'people|children|students|parents|teenagers|adults|employees|workers|citizens|tourists|young people|old people|elderly people';

/**
 * The match is in a subject slot: at the start of the sentence or a clause, after a comma, or after "I think",
 * optionally behind a quantifier ("Most", "A lot of", "Young"). Keeps "Meeting new people is fun", "What worries
 * people is ..." and "the safety of children is ..." out.
 */
const SUBJECT_SLOT =
  /(?:^|[,;:(]\s*|\b(?:because|but|so|if|when|whenever|where|while|although|though|since|why|how|nowadays|today|now|think|believe|feel|say|said|that)\s+)(?:(?:a lot of|lots of|most of the|many of the|some of the|all of the|most|many|some|all|young|old|older|younger|elderly|other|these|those|such|rich|poor|local|ordinary|modern|working|also|often|usually|still|now|sometimes|generally|always|never|really)\s+){0,3}$/i;
const inSubjectSlot = ({ before }: Context) => SUBJECT_SLOT.test(before);

const DETERMINER_AFTER = /^(?:the|a|an|my|your|his|her|its|our|their|this|that|these|those|some|any|it|them|him|me|us|you)$/i;

/** After the marked words: a clause boundary, so a singular noun is not a modifier ("problem areas"). */
const NOUN_ENDS =
  '(?=\\s*[.,;:!?)]|\\s*$|\\s+(?:is|are|was|were|have|has|that|which|who|in|of|for|to|on|at|from|with|about|and|or|but|because|i|we|they|you|he|she|can|could|will|would|should|may|might|do|did|today|nowadays|now|here|there|such|like)\\b)';

/** After an object noun, a boundary, so "make homework compulsory" (causative) is left alone. */
const OBJECT_ENDS =
  '(?=\\s*[.,;:!?)]|\\s*$|\\s+(?:with|for|at|after|before|every|in|on|and|together|alone|first|then|when|while|because|but|or|so|to|about|again|often|sometimes|yesterday|today|tonight|tomorrow|last|please|now|i|we|they|he|she)\\b)';

/** A fix that starts a sentence starts with a capital, like the words it replaces. */
const capitaliseLike = (model: string, fix: string, atStart: boolean) =>
  atStart && /^\p{Lu}/u.test(model) && fix ? fix.charAt(0).toUpperCase() + fix.slice(1) : fix;

/** Blank out quoted words with a non-space mark (offsets kept), so no pattern can match across a quotation. */
function maskQuotations(text: string): string {
  const stripped = stripQuotations(text);
  if (stripped === text) return text;
  let out = '';
  for (let i = 0; i < text.length; i += 1) out += stripped[i] === text[i] ? text[i] : '\u2060';
  return out;
}

/* ------------------------------------------------------------------ rules */

const PARTICIPLE: Readonly<Record<string, string>> = {
  went: 'gone', came: 'come', saw: 'seen', did: 'done', ate: 'eaten', began: 'begun', wrote: 'written', took: 'taken',
  gave: 'given', fell: 'fallen', rose: 'risen', grew: 'grown', drank: 'drunk', drove: 'driven', rode: 'ridden',
  spoke: 'spoken', broke: 'broken', chose: 'chosen', ran: 'run', swam: 'swum', sang: 'sung', threw: 'thrown',
  knew: 'known', flew: 'flown', stole: 'stolen', forgot: 'forgotten',
};

const REGULARISED: Readonly<Record<string, readonly [string, string]>> = {
  rised: ['rose', 'risen'], arised: ['arose', 'arisen'], falled: ['fell', 'fallen'], growed: ['grew', 'grown'],
  teached: ['taught', 'taught'], buyed: ['bought', 'bought'], thinked: ['thought', 'thought'], catched: ['caught', 'caught'],
  choosed: ['chose', 'chosen'], spended: ['spent', 'spent'], builded: ['built', 'built'], feeled: ['felt', 'felt'],
  keeped: ['kept', 'kept'], sleeped: ['slept', 'slept'], speaked: ['spoke', 'spoken'], writed: ['wrote', 'written'],
  drived: ['drove', 'driven'], losed: ['lost', 'lost'], meeted: ['met', 'met'], telled: ['told', 'told'],
  breaked: ['broke', 'broken'], bringed: ['brought', 'brought'], knowed: ['knew', 'known'], throwed: ['threw', 'thrown'],
  drawed: ['drew', 'drawn'], seeked: ['sought', 'sought'], goed: ['went', 'gone'], runned: ['ran', 'run'],
  sayed: ['said', 'said'], weared: ['wore', 'worn'], becomed: ['became', 'become'],
  understanded: ['understood', 'understood'], forgetted: ['forgot', 'forgotten'], hurted: ['hurt', 'hurt'],
  cutted: ['cut', 'cut'], gived: ['gave', 'given'], taked: ['took', 'taken'], maked: ['made', 'made'],
};

const COMPARATIVES =
  'easier|better|worse|bigger|smaller|cheaper|faster|harder|higher|lower|larger|longer|shorter|greater|stronger|richer|happier|healthier|safer|simpler|busier|quicker|wider|cleaner|warmer|colder|hotter|nicer|weaker|poorer|heavier|lighter|deeper|closer|earlier|later|newer';
const SUPERLATIVES =
  'easiest|best|worst|biggest|smallest|cheapest|fastest|hardest|highest|lowest|largest|longest|shortest|greatest|strongest|richest|happiest|healthiest|safest|simplest|busiest|quickest|widest|cleanest|warmest|coldest|hottest|nicest|weakest|poorest|heaviest|deepest|closest|earliest|latest|newest|oldest|youngest';

const NUMBER_WORDS = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|a hundred';

const UNCOUNTABLE_RE = new RegExp(`\\b(?<x>${alt(Object.keys(UNCOUNTABLE_PLURALS))})\\b`, 'i');

export const LANGUAGE_RULES: readonly Rule[] = [
  /* ---------------------------------------------------------------- verbs that take no preposition */
  {
    id: 'discuss-about',
    re: /\b(?<v>discuss(?:es|ed|ing)?)\s+about\b/i,
    fix: (m) => m.groups?.v ?? 'discuss',
    reason: "'Discuss' takes a direct object, with no 'about': discuss the problem.",
    criterion: 'grammar',
  },
  {
    id: 'explain-describe-about',
    re: /\b(?<v>(?:explain|describe)(?:s|d|ed|ing)?)\s+about\b/i,
    fix: (m) => m.groups?.v ?? '',
    reason: "'Explain' and 'describe' take a direct object: explain the rules, describe the place.",
    criterion: 'grammar',
  },
  {
    id: 'mention-about',
    re: /\b(?<v>mention(?:s|ed|ing)?)\s+about\b/i,
    fix: (m) => m.groups?.v ?? 'mention',
    reason: "As a verb, 'mention' needs no 'about': mention the problem.",
    criterion: 'grammar',
    when: ({ before }) => !/\b(?:a|the|no|any|brief|special|passing)\s*$/i.test(before),
  },
  {
    id: 'emphasise-on',
    re: /\b(?<v>emphasi[sz](?:e|es|ed|ing))\s+on\b/i,
    fix: (m) => m.groups?.v ?? 'emphasise',
    reason: "The verb 'emphasise' needs no 'on' (the noun does: put emphasis on).",
    criterion: 'grammar',
  },
  {
    id: 'comprise-of',
    re: /\b(?<v>compris(?:e|es|ed|ing))\s+of\b/i,
    fix: (m) => m.groups?.v ?? 'comprise',
    reason: "'Comprise' needs no 'of': the course comprises six modules (or consists of six modules).",
    criterion: 'grammar',
    when: ({ before }) => !/\b(?:is|are|was|were|be|been|being)\s*$/i.test(before),
  },
  {
    id: 'is-consisted-of',
    re: /\b(?<x>(?<be>is|are|was|were)\s+consisted\s+of)\b/i,
    fix: (m) => (/^(?:was|were)$/i.test(m.groups?.be ?? '') ? 'consisted of' : /^are$/i.test(m.groups?.be ?? '') ? 'consist of' : 'consists of'),
    reason: "'Consist of' is never passive: the course consists of six modules.",
    criterion: 'grammar',
  },
  {
    id: 'is-consisting-of',
    re: /\b(?<x>(?<be>is|are)\s+consisting\s+of)\b/i,
    fix: (m) => (/^are$/i.test(m.groups?.be ?? '') ? 'consist of' : 'consists of'),
    reason: "'Consist of' describes a state, so it is not used with -ing: it consists of three parts.",
    criterion: 'grammar',
  },
  {
    id: 'cope-up',
    re: /\b(?<v>cop(?:e|es|ed|ing))\s+up\s+with\b/i,
    fix: (m) => `${m.groups?.v ?? 'cope'} with`,
    reason: "The phrase is 'cope with', without 'up'.",
    criterion: 'lexical',
  },
  {
    id: 'return-back',
    re: /\b(?<v>return(?:s|ed|ing)?|revert(?:s|ed|ing)?|repl(?:y|ies|ied|ying))\s+back\b/i,
    fix: (m) => m.groups?.v ?? '',
    reason: (m) => `'${/^return/i.test(m.groups?.v ?? '') ? 'Return' : /^revert/i.test(m.groups?.v ?? '') ? 'Revert' : 'Reply'}' already means 'back', so leave 'back' out.`,
    criterion: 'lexical',
  },
  {
    id: 'interested-about',
    re: /\binterested\s+(?<x>about)\b(?!\s+(?:\d|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty|a\s+(?:year|month|week|decade)|half|an\s+hour))/i,
    fix: 'in',
    reason: "We say 'interested in': I am interested in history.",
    criterion: 'grammar',
  },
  {
    id: 'depend-of',
    re: /\b(?<v>depend(?:s|ed|ing|ent)?)\s+(?<x>of)\b/i,
    fix: 'on',
    reason: "We say 'depend on': it depends on the price.",
    criterion: 'grammar',
  },
  {
    id: 'responsible-of',
    re: /\bresponsible\s+(?<x>of)\b/i,
    fix: 'for',
    reason: "We say 'responsible for': parents are responsible for their children.",
    criterion: 'grammar',
  },
  {
    id: 'good-in-subject',
    re: /\b(?:good|bad|terrible)\s+(?<x>in)\s+(?:maths|math|mathematics|english|science|sports?|languages|physics|chemistry|biology|history|drawing|cooking)\b/i,
    fix: 'at',
    reason: "For skills and school subjects we say 'good at': good at maths.",
    criterion: 'grammar',
  },
  {
    id: 'listen-music',
    re: /\b(?<x>listen(?:s|ed|ing)?)\s+(?:music|songs?|the radio|podcasts?)\b/i,
    fix: (_m, x) => `${x} to`,
    reason: "'Listen' needs 'to' before its object: listen to music.",
    criterion: 'grammar',
  },
  {
    id: 'arrive-to',
    re: /\b(?<v>arriv(?:e|es|ed|ing))\s+(?<x>to)\s+(?=(?:the|my|our|their|this|his|her)\b)/i,
    fix: 'at',
    reason: "We arrive at a place (or in a city or country), never 'arrive to'.",
    criterion: 'grammar',
  },
  {
    id: 'go-to-home',
    re: /\b(?:go|goes|went|going|gone|come|comes|came|coming|return|returns|returned|returning|get|gets|got|walk|walked|drive|drove)\s+(?<x>to\s+home)(?=\s*[.,;!?]|\s*$|\s+(?:and|after|before|at|by|from|with|because|so|when|early|late|alone|together|every|on|in|for|now|again|but|or|then|safely|quickly|i|we|they|he|she)\b)/i,
    fix: 'home',
    reason: "'Home' needs no 'to' after verbs of movement: go home, come home.",
    criterion: 'grammar',
  },
  {
    id: 'to-abroad',
    re: /\b(?<x>(?:to|in)\s+abroad)\b/i,
    fix: 'abroad',
    reason: "'Abroad' is an adverb, so it takes no 'to' or 'in': study abroad, travel abroad.",
    criterion: 'grammar',
  },
  {
    id: 'go-to-shopping',
    re: /\b(?<v>go|goes|went|going|gone)\s+(?<x>to\s+(?<a>shopping|swimming|fishing|camping|hiking|jogging|skiing|sightseeing))(?=\s*[.,;!?]|\s*$|\s+(?:with|in|on|at|and|every|for|because|when|after|before|together|alone|again|once|twice|i|we)\b)/i,
    fix: (m) => m.groups?.a ?? '',
    reason: "With activities ending in -ing we say 'go shopping', with no 'to'.",
    criterion: 'grammar',
  },
  {
    id: 'enter-into-place',
    re: /\b(?<v>enter(?:s|ed|ing)?)\s+(?<x>into)\s+(?=(?:the|a|my|our|their)\s+(?:room|house|building|class|classroom|office|hall|shop|city|country|station|airport|stadium)\b)/i,
    fix: '',
    reason: "'Enter' a place needs no 'into': enter the room.",
    criterion: 'grammar',
  },
  {
    id: 'lack-of-verb',
    re: /\b(?:I|we|they|people|students|children|schools|cities|countries|he|she|who|can|will)\s+(?<v>lack(?:s|ed)?)\s+(?<x>of)\b/i,
    fix: '',
    reason: "As a verb, 'lack' needs no 'of': many schools lack equipment.",
    criterion: 'grammar',
  },
  {
    id: 'request-for',
    re: /\b(?:I|we|to|kindly|please|would like to)\s+(?<v>request)\s+(?<x>for)\b/i,
    fix: '',
    reason: "As a verb, 'request' needs no 'for': I request a refund (the noun takes it: a request for a refund).",
    criterion: 'grammar',
  },

  /* ---------------------------------------------------------------- verb patterns */
  {
    id: 'despite-of',
    re: /\b(?<x>despite\s+of)\b/i,
    fix: 'despite',
    reason: "Use 'despite' or 'in spite of', never 'despite of'.",
    criterion: 'grammar',
  },
  {
    id: 'in-spite-the',
    re: /\b(?<x>in\s+spite)\s+(?=(?:the|this|that|its|their|his|her|my|our|a|an)\b)/i,
    fix: 'in spite of',
    reason: "'In spite' always needs 'of': in spite of the cost.",
    criterion: 'grammar',
  },
  {
    id: 'inspite',
    re: /\b(?<x>inspite)\b/i,
    fix: 'in spite',
    reason: "'In spite of' is written as three words.",
    criterion: 'grammar',
    written: true,
  },
  {
    id: 'despite-clause',
    re: /\b(?<x>despite|in\s+spite\s+of)\s+(?:it|they|he|she|we|I|there|this|people)\s+(?:is|are|was|were|has|have|had|can|will|do|does|did)\b(?!\s+(?:said|known|believed|thought|considered|claimed|reported|called|named|described|seen|expected)\b)/i,
    fix: 'although',
    reason: "'Despite' is followed by a noun or -ing form, not a clause. Before a clause, use 'although'.",
    criterion: 'grammar',
  },
  {
    id: 'because-of-clause',
    re: /\b(?<x>because\s+of|due\s+to)\s+(?:it|they|he|she|we|I|there|people)\s+(?:is|are|was|were|has|have|had|can|will|do|does|did)\b/i,
    fix: 'because',
    reason: "'Because of' and 'due to' come before a noun. Before a clause (subject and verb), use 'because'.",
    criterion: 'grammar',
  },
  {
    id: 'can-able-to',
    re: /\b(?<x>(?<m>can|could|will|would|should|must|may|might)\s+(?<be>be\s+)?able\s+to)\b/i,
    fix: (m) => ((m.groups?.m ?? '').toLowerCase() === 'can' ? 'can' : `${m.groups?.m ?? ''} be able to`),
    reason: (m) => (m.groups?.be ? "'Can' already means 'be able to', so use one or the other: can go, or will be able to go." : "After a modal verb, 'able to' needs 'be': will be able to go, or simply can go."),
    criterion: 'grammar',
    // "could be able to" is wordy but used; only "can be able to" is a clear slip.
    when: ({ m }) => !m.groups?.be || /^can$/i.test(m.groups?.m ?? ''),
  },
  {
    id: 'modal-to',
    re: new RegExp(`\\b(?<x>(?<m>must|should|would rather|had better|['’]d rather|['’]d better|needn['’]t)\\s+to)\\s+(?=(?:${BASE_VERBS}|be|feel|think|understand|recycle|reduce|invest|protect)\\b)`, 'i'),
    fix: (m) => m.groups?.m ?? '',
    reason: "Modal verbs such as 'must', 'should' and 'would rather' are followed by the base verb, without 'to'.",
    criterion: 'grammar',
    when: ({ before }) => !/\b(?:a|the|this|that|any)\s+$/i.test(before) && !/\b(?:whatever|what|all)\s+(?:\w+\s+)?$/i.test(before),
  },
  {
    id: 'modal-past-form',
    re: /\b(?<mod>can|could|should|must|will|would)\s+(?:not\s+)?(?<x>has|had|was|were|is|does|did|goes|went|gets|got|makes|made|took|takes|came|comes|saw|gave|gives|said|says|lives|works|wants|needs|likes|knew|knows|became|bought|thought|felt|left|found)\b(?![-’'])/i,
    fix: (m, x) => {
      const map: Record<string, string> = {
        has: 'have', had: 'have', was: 'be', were: 'be', is: 'be', does: 'do', did: 'do', goes: 'go', went: 'go', gets: 'get', got: 'get',
        makes: 'make', made: 'make', took: 'take', takes: 'take', came: 'come', comes: 'come', saw: 'see', gave: 'give', gives: 'give',
        said: 'say', says: 'say', lives: 'live', works: 'work', wants: 'want', needs: 'need', likes: 'like', knew: 'know', knows: 'know',
        became: 'become', bought: 'buy', thought: 'think', felt: 'feel', left: 'leave', found: 'find',
      };
      return map[x.toLowerCase()] ?? x;
    },
    reason: "After a modal verb (can, will, should ...) use the base form: she can go, it will make.",
    criterion: 'grammar',
    when: ({ before }) => !/\b(?:the|his|her|their|my|your|our|free|political|good|ill|own|a|its|whose)\s*$/i.test(before),
  },
  {
    id: 'did-not-past',
    re: /\b(?:didn['’]t|did\s+not|doesn['’]t|does\s+not|don['’]t|do\s+not)\s+(?<x>went|came|saw|took|gave|made|got|had|told|said|bought|thought|felt|knew|left|found|ate|wrote|began|brought|tried|played|watched|liked|wanted|needed|goes|comes|says|likes|wants|needs|has|does|makes|takes|gets|knows|lives|works)\b(?![-’'])/i,
    fix: (_m, x) => {
      const map: Record<string, string> = {
        went: 'go', came: 'come', saw: 'see', took: 'take', gave: 'give', made: 'make', got: 'get', had: 'have', told: 'tell', said: 'say',
        bought: 'buy', thought: 'think', felt: 'feel', knew: 'know', left: 'leave', found: 'find', ate: 'eat', wrote: 'write', began: 'begin',
        brought: 'bring', tried: 'try', played: 'play', watched: 'watch', liked: 'like', wanted: 'want', needed: 'need', goes: 'go',
        comes: 'come', says: 'say', likes: 'like', wants: 'want', needs: 'need', has: 'have', does: 'do', makes: 'make', takes: 'take',
        gets: 'get', knows: 'know', lives: 'live', works: 'work',
      };
      return map[x.toLowerCase()] ?? x;
    },
    reason: "After 'do', 'does' or 'did' (not), use the base form: I didn't go, she doesn't like.",
    criterion: 'grammar',
  },
  {
    id: 'to-past-form',
    re: /\bto\s+(?<x>went|came|did|goes|comes|does|took|gave)\b(?![-’'])/i,
    fix: (_m, x) => ({ went: 'go', came: 'come', did: 'do', goes: 'go', comes: 'come', does: 'do', took: 'take', gave: 'give' } as Record<string, string>)[x.toLowerCase()] ?? x,
    reason: "After 'to', use the base form of the verb: to go, to come.",
    criterion: 'grammar',
  },
  {
    id: 'have-past-simple',
    re: /\b(?:has|have|had|having|['’]ve)\s+(?:not\s+|never\s+|already\s+|just\s+|also\s+|recently\s+|ever\s+|finally\s+)?(?<x>went|came|saw|ate|began|wrote|took|gave|fell|rose|grew|drank|drove|rode|spoke|broke|chose|ran|swam|sang|threw|knew|flew|stole)\b(?![-’'])/i,
    fix: (_m, x) => PARTICIPLE[x.toLowerCase()] ?? x,
    reason: (_m, x) => `After 'have', use the past participle: ${PARTICIPLE[x.toLowerCase()] ?? x}, not ${x.toLowerCase()}.`,
    criterion: 'grammar',
    when: ({ m, before }) => !/\b(?:have|has|had|['’]ve|['’]d)\s+(?:\w+\s+)?$/i.test(before) && !(/\b(?:I|we|you|they|he|she)\s+$/i.test(before) && !SUBJECT_SLOT.test(before.replace(/\b(?:I|we|you|they|he|she)\s+$/i, ''))) && ((m.groups?.x ?? '').toLowerCase() !== 'rose' || /^\s*(?:by|to|from|sharply|steadily|slightly|significantly|dramatically|considerably|rapidly|gradually|again|above|\d|[.,;])/i.test(m.input.slice((m.index ?? 0) + m[0].length))),
  },
  {
    id: 'regularised-past',
    re: new RegExp(`\\b(?<x>${Object.keys(REGULARISED).join('|')})\\b`, 'i'),
    fix: (m, x) => {
      const [past, participle] = REGULARISED[x.toLowerCase()] ?? [x, x];
      const before = m.input.slice(0, m.index);
      return /\b(?:has|have|had|having|been|be|is|are|was|were|['’]ve|['’]s)\s+(?:not\s+|never\s+|already\s+|just\s+|also\s+)?$/i.test(before) ? participle : past;
    },
    reason: (_m, x) => `This verb is irregular: ${REGULARISED[x.toLowerCase()]?.join(' / ') ?? x}.`,
    criterion: 'grammar',
  },
  {
    id: 'look-forward-to-verb',
    re: new RegExp(`\\blook(?:s|ed|ing)?\\s+forward\\s+to\\s+(?<x>${BASE_VERBS})\\b(?![-’'])`, 'i'),
    fix: (_m, x) => ing(x),
    reason: "In 'look forward to', 'to' is a preposition, so the verb takes -ing: I look forward to hearing from you.",
    criterion: 'grammar',
  },
  {
    id: 'used-to-ing',
    re: new RegExp(`\\b(?:I|we|they|he|she|you)\\s+(?:never\\s+|always\\s+|often\\s+|also\\s+)?used\\s+to\\s+(?<x>${ING_VERBS})\\b`, 'i'),
    fix: (_m, x) => baseOf(x),
    reason: "For a past habit, 'used to' takes the base verb: I used to play. ('Be used to' + -ing means 'be accustomed to'.)",
    criterion: 'grammar',
    when: ({ before }) => !/\b(?:get|got|getting|be|been|am|is|are|was|were)\s+$/i.test(before),
  },
  {
    id: 'be-used-to-base',
    re: /\b(?:I\s+am|I['’]m|I\s+was|I\s+got|I\s+get|we\s+are|we['’]re|we\s+were|we\s+got|he\s+is|she\s+is|he['’]s|she['’]s|he\s+was|she\s+was)\s+(?:not\s+|so\s+|really\s+|quite\s+|very\s+|now\s+|already\s+)?used\s+to\s+(?<x>wake|get|go|live|eat|drive|speak|take|make|have|see|spend|use|buy|leave|read|write|stay|sit|wear|commute|share|pay|hear|come|find)\b(?![-’'])/i,
    fix: (_m, x) => ing(x),
    reason: "'Be used to' means 'be accustomed to', and 'to' is a preposition here, so the verb takes -ing: I am used to waking up early.",
    criterion: 'grammar',
  },
  {
    id: 'verb-to-ing',
    re: new RegExp(`\\b(?<x>(?<v>enjoy(?:s|ed|ing)?|avoid(?:s|ed|ing)?|suggest(?:s|ed|ing)?|recommend(?:s|ed|ing)?|mind(?:s|ed)?|succeed(?:s|ed|ing)?|worth)\\s+to\\s+(?<b>${BASE_VERBS}))\\b(?![-’'])`, 'i'),
    fix: (m) => {
      const v = m.groups?.v ?? '';
      const linker = /^succeed/i.test(v) ? ' in ' : ' ';
      return `${v}${linker}${ing(m.groups?.b ?? '')}`;
    },
    // "Visitors are recommended to book": the passive takes 'to'.
    when: ({ before, m }) => /^worth$/i.test(m.groups?.v ?? '') || !/\b(?:is|are|was|were|be|been|being|it['’]s)\s+(?:\w+ly\s+|also\s+|not\s+)?$/i.test(before),
    reason: (m) => (/^succeed/i.test(m.groups?.v ?? '') ? "We say 'succeed in' + -ing: they succeeded in getting a place." : `'${(m.groups?.v ?? '').toLowerCase()}' is followed by -ing, not 'to': enjoy reading, worth visiting.`),
    criterion: 'grammar',
  },
  {
    id: 'in-order-to-ing',
    re: new RegExp(`\\bin\\s+order\\s+to\\s+(?<x>${ING_VERBS})\\b`, 'i'),
    fix: (_m, x) => baseOf(x),
    reason: "'In order to' is followed by the base verb: in order to save money.",
    criterion: 'grammar',
  },
  {
    id: 'make-let-to',
    re: new RegExp(`\\b(?<v>let|lets|make|makes|made|making)\\s+(?<o>me|him|us|them|you|people|children|students)\\s+(?<x>to)\\s+(?=(?:${BASE_VERBS}|feel|think|believe|understand|realise|realize|want|work|stay|wait|become)\\b)`, 'i'),
    fix: '',
    reason: (m) => `After '${(m.groups?.v ?? 'make').toLowerCase()} someone', use the verb without 'to': ${/^let/i.test(m.groups?.v ?? '') ? 'let them go' : 'made me laugh'}.`,
    criterion: 'grammar',
    when: ({ before }) => !/\b(?:be|been|being|is|are|was|were)\s+$/i.test(before),
  },
  {
    id: 'suggest-someone-to',
    re: new RegExp(`\\b(?<v>suggest(?:s|ed|ing)?)\\s+(?<o>me|him|us)\\s+to\\s+(?<b>${BASE_VERBS})\\b`, 'i'),
    fix: (m) => {
      const who: Record<string, string> = { me: 'I', him: 'he', us: 'we' };
      return `${m.groups?.v ?? 'suggest'} that ${who[(m.groups?.o ?? '').toLowerCase()] ?? 'they'} ${m.groups?.b ?? ''}`;
    },
    reason: "'Suggest' is not followed by someone + 'to': suggest that he goes, or suggest going.",
    criterion: 'grammar',
  },
  {
    id: 'prevent-to',
    re: new RegExp(`\\bprevent(?:s|ed|ing)?\\s+(?:them|him|her|us|me|you|people|children|students|drivers|users|teenagers|citizens|employees|workers|others|anyone|everyone|young people)\\s+(?<x>to\\s+(?<b>${BASE_VERBS}))\\b(?![-’'])`, 'i'),
    fix: (m) => `from ${ing(m.groups?.b ?? '')}`,
    reason: "We say 'prevent someone from doing something': prevent drivers from speeding.",
    criterion: 'grammar',
  },
  {
    id: 'explain-me',
    re: /\b(?<v>explain(?:s|ed|ing)?)\s+(?<o>me|us|him)\b(?!\s+to\b)/i,
    fix: (m) => `${m.groups?.v ?? 'explain'} to ${m.groups?.o ?? 'me'}`,
    reason: "'Explain' needs 'to' before the person: explain to me how it works.",
    criterion: 'grammar',
  },
  {
    id: 'say-me',
    re: /\b(?<v>say|says|said|saying)\s+(?<o>me|us|him)\b(?!\s+(?:as|and|or)\b)/i,
    fix: (m) => {
      const v = (m.groups?.v ?? '').toLowerCase();
      const tell: Record<string, string> = { say: 'tell', says: 'tells', said: 'told', saying: 'telling' };
      return `${tell[v] ?? 'tell'} ${m.groups?.o ?? 'me'}`;
    },
    reason: "With a person as the object, use 'tell': tell me, she told us.",
    criterion: 'grammar',
  },
  {
    id: 'very-much-position',
    re: /\b(?<x>(?<v>like|likes|liked|love|loves|loved|enjoy|enjoys|enjoyed)\s+very\s+much)\s+(?=(?:the|my|to|playing|reading|watching|going|cooking|travelling|listening|swimming|this|that|these|those|[a-z]+ing)\b)/i,
    fix: (m) => `really ${m.groups?.v ?? 'like'}`,
    reason: "'Very much' goes after the object: I like reading very much. Or say 'I really like reading'.",
    criterion: 'grammar',
  },
  {
    id: 'very-like',
    re: /\b(?:I|we|they|you|he|she)\s+(?<x>very\s+(?<v>like|love|enjoy|want|hate|liked|loved|enjoyed|wanted|hated|likes|loves|enjoys|wants))\b/i,
    fix: (m) => `really ${m.groups?.v ?? ''}`,
    reason: "'Very' cannot go before a verb. Use 'really': I really like it, or I like it very much.",
    criterion: 'grammar',
  },

  /* ---------------------------------------------------------------- agreement */
  {
    id: 'people-verb-s',
    re: new RegExp(`\\b(?:${PLURAL_SUBJECTS})\\s+(?:also\\s+|often\\s+|usually\\s+|always\\s+|still\\s+|really\\s+)?(?<x>${VERB_S})\\b(?![-’'])`, 'i'),
    fix: (_m, x) => unS(x),
    reason: "'People' (and other plural subjects) take a plural verb: people think, children are.",
    criterion: 'grammar',
    when: inSubjectSlot,
  },
  {
    id: 'plural-who-verb-s',
    re: new RegExp(`\\b(?:${PLURAL_SUBJECTS}|those)\\s+who\\s+(?:also\\s+|often\\s+|still\\s+)?(?<x>${VERB_S}|lives|works|owns|wants)\\b(?![-’'])`, 'i'),
    fix: (_m, x) => unS(x),
    reason: "'Who' takes the verb of the noun it refers to: people who live, students who have.",
    criterion: 'grammar',
  },
  {
    id: 'everyone-plural-verb',
    re: /\b(?:everyone|everybody|someone|somebody|nobody|anyone|anybody)\s+(?:also\s+|really\s+|always\s+|still\s+)?(?<x>are|have|do|don['’]t|want|need|think|know|feel|seem|say)\b(?![-’'])/i,
    fix: (_m, x) => ({ are: 'is', have: 'has', do: 'does', "don't": "doesn't", 'don’t': 'doesn’t', like: 'likes', want: 'wants', need: 'needs', think: 'thinks', know: 'knows', feel: 'feels', seem: 'seems', say: 'says' } as Record<string, string>)[x.toLowerCase()] ?? x,
    reason: "'Everyone', 'someone' and 'nobody' take a singular verb: everyone is, nobody knows.",
    criterion: 'grammar',
    when: (c) => inSubjectSlot(c) && !/\bnot\s+$/i.test(c.before),
  },
  {
    id: 'he-base-verb',
    re: new RegExp(`\\b(?:he|she|it)\\s+(?:also\\s+|often\\s+|usually\\s+|always\\s+|never\\s+|still\\s+|really\\s+|sometimes\\s+)?(?<x>${THIRD_BASE})\\b(?![-’'])`, 'i'),
    fix: (_m, x) => THIRD_PERSON[x.toLowerCase()] ?? x,
    reason: "With he, she or it in the present simple, the verb needs -s: she works, it seems.",
    criterion: 'grammar',
    when: (c) => inSubjectSlot(c) && !/\bthat\s+$/i.test(c.before) && !/\b(?:let|lets|make|makes|made|help|helps|helped|have|has|had|see|saw|watch|watched|hear|heard|feel|felt|notice|noticed)\s+(?:\w+\s+)?$/i.test(c.before),
  },
  {
    id: 'he-dont',
    re: /\b(?<s>he|she|it|everyone|everybody|nobody|somebody|someone|anyone|anybody)\s+(?<x>don['’]?t|do\s+not)\b/i,
    fix: (_m, x) => (/not/i.test(x) ? 'does not' : x.includes('’') ? 'doesn’t' : "doesn't"),
    reason: "With he, she or it, use 'doesn't': he doesn't know.",
    criterion: 'grammar',
    when: (c) => !/\b(?:let|lets|make|makes|made|help|helps|have|has|had|see|saw|watch|why|nor|neither|does|did|will|would|should|could|can)\s+$/i.test(c.before),
  },
  {
    id: 'people-is-plural',
    re: /\b(?:many|most|some|other|these|those|several|young|old|elderly|a lot of|lots of)\s+(?<x>peoples)\b(?![-’'])(?!\s+of\b)/i,
    fix: 'people',
    reason: "'People' is already plural, so it takes no -s.",
    criterion: 'grammar',
  },
  {
    id: 'childs',
    re: /\b(?<x>childs)\b/i,
    fix: 'children',
    reason: "The plural of 'child' is 'children'.",
    criterion: 'grammar',
  },
  {
    id: 'there-is-plural',
    re: /\b(?<x>there\s+(?<v>is|was)|there['’]s)\s+(?=(?:many|several|few|a few|two|three|four|five|numerous|various|so many|too many|hundreds of|thousands of|millions of)\s+(?!(?:times|minutes|hours|days|weeks|months|years|percent|metres|miles|kilometres|dollars|pounds|euros)\b)[a-z]+s\b)/i,
    fix: (m) => (/^was$/i.test(m.groups?.v ?? '') ? 'there were' : 'there are'),
    reason: "Before a plural noun, use 'there are' (or 'there were'): there are many parks.",
    criterion: 'grammar',
  },
  {
    id: 'there-have',
    re: /\b(?<x>there\s+(?:have|has))\s+(?=(?<n>many|a lot of|lots of|several|a|an|no|two|three|few|plenty of|some)\b)/i,
    fix: (m) => (/^an?$/i.test(m.groups?.n ?? '') ? 'there is' : 'there are'),
    reason: "To say that something exists, use 'there is' or 'there are', not 'there have'.",
    criterion: 'grammar',
  },
  {
    id: 'number-of-plural-verb',
    re: /\bthe\s+number\s+of\s+(?!(?:who|that|which|whom|whose|than|in|on|at|of|for|to|from|by|with)\b)[a-z-]+\s+(?<x>are|were|have)\b/i,
    fix: (_m, x) => ({ are: 'is', were: 'was', have: 'has' } as Record<string, string>)[x.toLowerCase()] ?? x,
    reason: "'The number of ...' takes a singular verb: the number of cars has risen. ('A number of' takes a plural one.)",
    criterion: 'grammar',
  },
  {
    id: 'each-of-plural-verb',
    re: /\beach\s+of\s+(?:the|these|those|them|us|our|my|their)\s+(?:[a-z]+\s+)?(?<x>are|have|were)\b/i,
    fix: (_m, x) => ({ are: 'is', were: 'was', have: 'has' } as Record<string, string>)[x.toLowerCase()] ?? x,
    reason: "'Each of' takes a singular verb: each of the rooms has a balcony.",
    criterion: 'grammar',
    when: ({ m }) => !/\b(?:who|that|which)\b/i.test(m[0]),
  },

  /* ---------------------------------------------------------------- nouns and determiners */
  {
    id: 'one-of-the-singular',
    re: new RegExp(`\\bone\\s+of\\s+(?:the|my|our|their|his|her|its|your|these|those)\\s+(?:(?:most|least|very)\\s+)?(?:[a-z]+\\s+)?(?<x>${alt(COUNT_NOUNS)})${NOUN_ENDS}`, 'i'),
    fix: (_m, x) => pluralise(x),
    reason: "After 'one of the', use a plural noun: one of the best things.",
    criterion: 'grammar',
    // "one of the family" is an idiom.
    when: ({ m }) => !/^family$/i.test(m.groups?.x ?? ''),
  },
  {
    id: 'quantifier-singular',
    re: new RegExp(`\\b(?<q>many|several|various|numerous|a few|these|those|two|three|four|five|six|seven|eight|nine|ten)\\s+(?:(?:main|major|key|big|small|important|different|other|new|good|serious|common|great)\\s+)?(?<x>${alt(COUNT_NOUNS)})${NOUN_ENDS}`, 'i'),
    fix: (_m, x) => pluralise(x),
    reason: (m) => `After '${(m.groups?.q ?? 'many').toLowerCase()}', use a plural noun.`,
    criterion: 'grammar',
    // "Many factor in the cost", "These rule out ...": a pronoun and a verb.
    when: ({ m }) => !/^(?:factor|rule)$/i.test(m.groups?.x ?? ''),
  },
  {
    id: 'each-every-plural',
    re: new RegExp(`\\b(?<d>each|every|another|this)\\s+(?<x>${alt(PLURAL_NOUNS)}|people)\\b(?![-’'])`, 'i'),
    fix: (m, x) => {
      if (x.toLowerCase() === 'people') return /^this$/i.test(m.groups?.d ?? '') ? 'people' : 'person';
      return singular(x);
    },
    reason: (m) => (/^this$/i.test(m.groups?.d ?? '') ? "'This' goes with a singular noun; for plurals use 'these'." : `'${(m.groups?.d ?? '').toLowerCase()}' goes with a singular noun: each student, every person.`),
    criterion: 'grammar',
    // "this people" has its own rule.
    when: ({ m }) => !/^this$/i.test(m.groups?.d ?? ''),
  },
  {
    id: 'this-people',
    re: /\b(?<x>this)\s+(?:people|children|students|problems|things)\b(?![-’'])/i,
    fix: 'these',
    reason: "'This' goes with a singular noun. With a plural, use 'these'.",
    criterion: 'grammar',
  },
  {
    id: 'most-of-people',
    re: /\b(?<x>most\s+of)\s+(?=(?:people|students|children|teenagers|parents|adults|countries|cities|families|young people|workers|employees)\b)/i,
    fix: 'most',
    reason: "Use 'most people' for people in general, or 'most of the people' for a particular group.",
    criterion: 'grammar',
  },
  {
    id: 'the-most-of',
    re: /\b(?<x>the\s+most\s+of)\s+(?=(?<n>people|students|children|them|us|my|our|their)\b)/i,
    fix: (m) => (/^(?:people|students|children)$/i.test(m.groups?.n ?? '') ? 'most' : 'most of'),
    reason: "Leave out 'the': most people, most of the time, most of them.",
    criterion: 'grammar',
    when: ({ before }) => !/\b(?:make|makes|made|making|get|gets|got|getting)\s+$/i.test(before),
  },
  {
    id: 'majority-no-article',
    re: /\b(?<x>majority)\s+of\b/i,
    fix: 'the majority',
    reason: "'Majority' needs an article: the majority of people.",
    criterion: 'grammar',
    // Any determiner or possessive in the three words before ("the vast majority", "a two-thirds majority").
    when: ({ before }) => !/\b(?:the|a|an|this|that|its|their|our|his|her|your|my)\s+(?:[\w-]+\s+){0,3}$/i.test(before) && !/['’]s?\s+(?:[\w-]+\s+){0,3}$/i.test(before),
  },
  {
    id: 'much-plural',
    re: /\b(?<x>much)\s+(?=(?:people|students|children|cars|countries|things|jobs|books|friends|problems|places|opportunities|vehicles|tourists|benefits|advantages|disadvantages|reasons|ways|factories|houses|families|workers|employees|hours|years|days|questions|ideas|cities|shops|trees)\b)/i,
    fix: 'many',
    reason: "With plural nouns use 'many' (or 'a lot of'); 'much' is for uncountable nouns such as time or money.",
    criterion: 'grammar',
    when: ({ before }) => !/\b(?:as|very|so|too|how|that|this)\s+$/i.test(before),
  },
  {
    id: 'many-uncountable',
    re: /\b(?<x>many)\s+(?=(?:money|information|advice|equipment|furniture|knowledge|homework|luggage|progress|damage|evidence|pollution)(?:\s*[.,;!?]|\s*$|\s+(?:is|was|are|were|and|or|to|in|on|for|from|about|than|that|which|as|at|by|with|but)\b))/i,
    fix: 'much',
    reason: "With uncountable nouns such as money or information, use 'much' (or 'a lot of'), not 'many'.",
    criterion: 'grammar',
  },
  {
    id: 'less-plural',
    re: /\b(?<x>less)\s+(?=(?:people|students|children|cars|vehicles|jobs|books|friends|problems|accidents|tourists|visitors|customers|workers|employees|houses|trees|opportunities|shops|families|crimes)\b(?![-’']))/i,
    fix: 'fewer',
    reason: "With plural nouns use 'fewer': fewer cars, fewer people. 'Less' is for uncountable nouns: less traffic.",
    criterion: 'grammar',
  },
  {
    id: 'a-lots-of',
    re: /\b(?<x>a\s+lots\s+of)\b/i,
    fix: 'a lot of',
    reason: "Say 'a lot of' or 'lots of', not 'a lots of'.",
    criterion: 'grammar',
  },
  {
    id: 'article-uncountable',
    re: /\b(?<x>an?)\s+(?=(?:advice|information|equipment|furniture|homework|luggage|baggage|news|research|evidence|feedback|machinery|scenery)(?:\s*[.,;!?]|\s+(?:about|on|for|from|to|in|of|that|which|is|was|and|or|with|by)\b))/i,
    fix: 'some',
    reason: "This noun is uncountable, so it takes no 'a': some advice, a piece of information.",
    criterion: 'grammar',
    when: ({ before }) => !/\b(?:such|what|quite|rather)\s+$/i.test(before),
  },
  {
    id: 'make-a-research',
    re: /\b(?<x>(?:make|makes|made|making|do|does|did|doing|done)\s+a\s+research)\b/i,
    fix: 'do research',
    reason: "'Research' is uncountable: do research, carry out research, or a piece of research.",
    criterion: 'lexical',
  },
  {
    id: 'researches-noun',
    re: /\b(?:recent|many|several|some|these|those|the|scientific|medical|previous|other|various|numerous|latest|new|academic)\s+(?<x>researches)\b/i,
    fix: 'research',
    reason: "As a noun, 'research' is uncountable: recent research shows ...",
    criterion: 'grammar',
  },
  {
    id: 'uncountable-plural',
    re: UNCOUNTABLE_RE,
    fix: (_m, x) => UNCOUNTABLE_PLURALS[x.toLowerCase()] ?? x,
    reason: (_m, x) => `'${UNCOUNTABLE_PLURALS[x.toLowerCase()] ?? x}' has no plural form.`,
    criterion: 'grammar',
    wordForm: true,
  },
  {
    id: 'number-adjective-plural',
    re: new RegExp(`\\b(?:a|an|the|my|our|this)\\s+(?:\\d+|${NUMBER_WORDS})-(?<x>years|months|weeks|days|hours|minutes|storeys|floors|metres|miles|kilometres)(?=-old\\b|\\s+[a-z])`, 'i'),
    fix: (_m, x) => x.replace(/s$/i, ''),
    reason: "A number before a noun works like an adjective, so it takes no -s: a three-month course, a ten-year-old boy.",
    criterion: 'grammar',
  },
  {
    id: 'number-hundreds',
    re: /\b(?:two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|\d{1,3}(?:\.\d+)?)\s+(?<x>(?<n>hundreds|thousands|millions|billions)(?:\s+of(?!\s+(?:the|them|these|those|us|our|their|my|thousands|millions)\b))?)\b/i,
    fix: (m) => (m.groups?.n ?? '').replace(/s$/i, ''),
    reason: "After an exact number, 'hundred', 'thousand' and 'million' take no -s and no 'of': three million people.",
    criterion: 'grammar',
    // "the early two thousands" names a decade.
    when: ({ before }) => !/\b(?:the|early|late|mid)\s+$/i.test(before),
  },
  {
    id: 'my-all',
    re: /\b(?<x>(?<p>my|our|their|his|her|your)\s+all)\s+(?=(?:friends|family|life|money|time|classmates|relatives|colleagues|children|students|savings|belongings)\b)/i,
    fix: (m) => `all ${(m.groups?.p ?? 'my').toLowerCase()}`,
    reason: "'All' comes before 'my', 'our' and 'their': all my friends.",
    criterion: 'grammar',
  },
  {
    id: 'article-a-an',
    re: /\b(?<x>[Aa]n)\s+(?=(?:university|universities|uniform|unique|unit|union|usual|useful|user|european|one-|once)\b|one\b(?!['’]))/,
    fix: 'a',
    reason: "Use 'a' before a 'you' or 'w' sound: a university, a useful idea, a one-day trip.",
    criterion: 'grammar',
    written: true,
  },
  {
    id: 'article-an-hour',
    re: /\b(?<x>[Aa])\s+(?=(?:hour|hours|hourly|honest|honestly|honour|honourable|honor|heir)\b)/,
    fix: (_m, x) => (x === 'A' ? 'An' : 'an'),
    reason: "Use 'an' before a silent 'h': an hour, an honest answer.",
    criterion: 'grammar',
    written: true,
    when: ({ before, m }) => (m.groups?.x === 'A' ? /^[\s"'“‘(]*$/.test(before) : true) && !/\b(?:grade|type|plan|vitamin|option|part|section|category|band|level|class|block|step|box|row|column|figure|table|question|paragraph|item|point|letter|answer|choice|list|model|version|phase|stage|zone|area|route|line|unit|chart|graph|map|diagram|country|city|company|group)\s+$/i.test(before),
  },
  {
    id: 'country-the',
    re: /\b(?:[Ii]n|[Tt]o|[Ff]rom|[Aa]cross|[Aa]round|[Tt]hroughout|[Ww]ithin|[Vv]isit|[Vv]isited|[Vv]isiting)\s+(?<x>UK|USA|US|UAE|United Kingdom|United States|Netherlands|Philippines)(?=\s*[.,;:!?)]|\s*$|\s+(?:and|for|to|in|is|was|because|where|last|next|this|when|but|or|I|we|with|as|after|before|since|until|now|so)\b)/,
    fix: (_m, x) => `the ${x}`,
    reason: (_m, x) => `Some country names need 'the': in the ${x}.`,
    criterion: 'grammar',
  },
  {
    id: 'decade-the',
    re: /\b(?:in|during|since|by)\s+(?<x>(?:19|20)?\d0['’]?s)(?=\s*[.,;:!?)]|\s*$|\s+(?:and|or|but|when|while|because|as|so|there|people|many|most|it|this|the|a|i|we|they|than|to|from)\b)/i,
    fix: (_m, x) => `the ${x}`,
    reason: "Decades need 'the': in the 1990s.",
    criterion: 'grammar',
  },

  /* ---------------------------------------------------------------- comparatives */
  {
    id: 'double-comparative',
    re: new RegExp(`\\b(?<x>more\\s+(?<c>${COMPARATIVES}))(?=\\s+than\\b|\\s+to\\s+[a-z]+|\\s*[.,;!?]|\\s*$|\\s+for\\b)`, 'i'),
    fix: (m) => m.groups?.c ?? '',
    reason: (m) => `'${(m.groups?.c ?? '').toLowerCase()}' is already a comparative, so leave out 'more'.`,
    criterion: 'grammar',
    when: ({ before }) => /\b(?:is|are|was|were|be|been|being|become|becomes|became|get|gets|got|getting|seem|seems|seemed|feel|feels|felt|look|looks|looked|sound|sounds|it['’]s|much|far|even|a lot|a bit|a little|slightly|lot)\s+$/i.test(before),
  },
  {
    id: 'double-superlative',
    re: new RegExp(`\\b(?<x>(?:the\\s+)?most\\s+(?<c>${SUPERLATIVES}))\\b`, 'i'),
    fix: (m) => `${/^the/i.test(m.groups?.x ?? '') ? 'the ' : ''}${m.groups?.c ?? ''}`,
    reason: (m) => `'${(m.groups?.c ?? '').toLowerCase()}' is already a superlative, so leave out 'most'.`,
    criterion: 'grammar',
  },
  {
    id: 'the-more-the-more',
    re: /^["'“‘(]?The\s+(?:more|less|better|harder|longer|earlier|sooner|bigger|older|fewer)\b[^.!?;]*?,\s+(?<x>(?<c>more|less|better|harder|longer|earlier|sooner|bigger|older|fewer))\b/i,
    fix: (m) => `the ${m.groups?.c ?? ''}`,
    reason: "Both halves of 'the more ..., the more ...' need 'the': the more you practise, the more confident you become.",
    criterion: 'grammar',
  },
  {
    id: 'enough-position',
    re: /\b(?<x>enough\s+(?<a>high|good|big|old|strong|fast|cheap|large|long|tall|rich|warm|easy|clear|safe|qualified|experienced|mature|confident))(?=\s+(?:to|for)\b|\s*[.;!?]|\s*$)/i,
    fix: (m) => `${m.groups?.a ?? ''} enough`,
    reason: "'Enough' goes after an adjective: high enough, old enough.",
    criterion: 'grammar',
  },
  {
    id: 'very-absolute',
    re: /\b(?<x>very\s+(?<a>amazing|excellent|fantastic|perfect|unique|huge|enormous|terrible|awful|essential|wonderful|gorgeous|horrible|brilliant|furious|exhausted|starving|freezing|boiling))\b/i,
    fix: (m) => {
      const a = (m.groups?.a ?? '').toLowerCase();
      return ['unique', 'perfect', 'essential'].includes(a) ? (m.groups?.a ?? '') : `absolutely ${m.groups?.a ?? ''}`;
    },
    reason: (m) => `'${(m.groups?.a ?? '').toLowerCase()}' is already a strong word, so it does not take 'very'.`,
    criterion: 'lexical',
  },
  {
    id: 'ing-ed-adjective',
    re: /\b(?:I|we)\s+(?:am|['’]m|are|['’]re|was|were|feel|felt|get|got|became|become)\s+(?:very\s+|so\s+|really\s+|quite\s+|extremely\s+|a\s+bit\s+|particularly\s+|also\s+)?(?<x>interesting|exciting|boring|tiring|disappointing|surprising|frightening|satisfying)\s+(?=(?:in|about|by|with)\b)/i,
    fix: (_m, x) => x.replace(/ing$/i, 'ed').replace(/tiried$/, 'tired').replace(/satisfyed$/i, 'satisfied').replace(/excitied$/, 'excited'),
    reason: (_m, x) => `Use -ed for how you feel and -ing for what causes it: I am ${x.toLowerCase().replace(/ing$/, 'ed').replace('satisfyed', 'satisfied')} in it; it is ${x.toLowerCase()}.`,
    criterion: 'lexical',
  },
  {
    id: 'i-am-agree',
    re: /\b(?<x>(?<s>I\s+am|I['’]m|we\s+are|we['’]re|they\s+are|they['’]re|he\s+is|she\s+is)\s+(?<n>not\s+)?(?:totally\s+|completely\s+|fully\s+|strongly\s+|partly\s+|also\s+)?(?<v>agree|disagree))\b(?![-’'])/i,
    fix: (m) => {
      const s = (m.groups?.s ?? 'I').split(/\s+|['’]/)[0] ?? 'I';
      const third = /^(?:he|she)$/i.test(s);
      const verb = (m.groups?.v ?? 'agree').toLowerCase();
      const adv = (m.groups?.x ?? '').match(/\b(totally|completely|fully|strongly|partly|also)\b/i)?.[1];
      if (m.groups?.n) return `${s} ${third ? "doesn't" : "don't"} ${adv ? `${adv.toLowerCase()} ` : ''}${verb}`;
      return `${s} ${adv ? `${adv.toLowerCase()} ` : ''}${third ? `${verb}s` : verb}`;
    },
    reason: "'Agree' is a verb, so it needs no 'am': I agree, I don't agree.",
    criterion: 'grammar',
  },
  {
    id: 'i-am-verb',
    re: /\b(?<x>I\s+am\s+(?<v>live|work|study|come|go|want|need|think|believe|have|know|prefer))\b(?![-’'])/i,
    fix: (m) => `I ${m.groups?.v ?? ''}`,
    reason: "In the present simple there is no 'am' before the verb: I live, I work.",
    criterion: 'grammar',
  },
  {
    id: 'i-born',
    re: /\b(?<x>I\s+(?:am\s+|['’]m\s+)?born)\s+(?=(?:in|on)\b)/i,
    fix: 'I was born',
    reason: "We say 'I was born': born is always passive and in the past.",
    criterion: 'grammar',
  },
  {
    id: 'am-having-family',
    re: /\b(?<x>(?<s>I\s+am|I['’]m|we\s+are|we['’]re|he\s+is|she\s+is)\s+having)\s+(?=(?:a|an|one|two|three|four|five|many|several)\s+(?:(?:elder|older|younger|little|big|twin)\s+)?(?:sisters?|brothers?|siblings?|cousins?)\b)/i,
    fix: (m) => {
      const s = (m.groups?.s ?? 'I').split(/\s+|['’]/)[0] ?? 'I';
      return `${s} ${/^(?:he|she)$/i.test(s) ? 'has' : 'have'}`;
    },
    reason: "'Have' for family and possessions is not used with -ing: I have two sisters.",
    criterion: 'grammar',
  },
  {
    id: 'it-depend',
    re: /\b(?:it|this)\s+(?<x>depend)\s+on\b/i,
    fix: 'depends',
    reason: "With 'it' or 'this' the verb needs -s: it depends on ...",
    criterion: 'grammar',
    when: ({ before }) => !/\b(?:does|did|do|will|would|can|could|may|might|must|shall|should|let|lets|make|makes|made|doesn['’]t|didn['’]t|not|to)\s+$/i.test(before),
  },
  {
    id: 'since-duration',
    re: new RegExp(`\\b(?<x>since)\\s+(?:\\d+|${NUMBER_WORDS}|many|several|a few|a couple of)\\s+(?:years|months|weeks|days|hours|decades|minutes)\\b(?!\\s+(?:ago|earlier|before|later|after|back|is|are|was|were|has|have|had|will|would|seems?|of)\\b)`, 'i'),
    fix: 'for',
    reason: "Use 'for' with a length of time (for five years) and 'since' with a starting point (since 2019).",
    criterion: 'grammar',
  },
  {
    id: 'between-to',
    re: /\bbetween\s+(?:the\s+years\s+)?(?:19|20)\d\d\s+(?<x>to|until|till)\s+(?:19|20)\d\d\b/i,
    fix: 'and',
    reason: "'Between' pairs with 'and': between 2005 and 2015 (or from 2005 to 2015).",
    criterion: 'grammar',
  },

  /* ---------------------------------------------------------------- sentence structure */
  {
    id: 'although-but',
    re: /^["'“‘(]?(?:although|even though)\b[^.!?;,]*,\s*(?<x>but)\s+/i,
    fix: '',
    reason: "'Although' already joins the two ideas, so leave out 'but'.",
    criterion: 'grammar',
  },
  {
    id: 'because-so',
    re: /^["'“‘(]?because\b[^.!?;,]*,\s*(?<x>so)\s+(?!(?:is|are|was|were|do|does|did|can|could|will|would|has|have|had|should|must)\b)/i,
    fix: '',
    reason: "'Because' already joins the two ideas, so leave out 'so'.",
    criterion: 'grammar',
  },
  {
    id: 'neither-or',
    re: /\bneither\s+(?:the|a|an|my|our|their|his|her|its|this|that|these|those|[a-z]+ing)\b(?:\s+(?!nor\b|or\b)[\w'’-]+){0,3}\s+(?<x>or)\b/i,
    fix: 'nor',
    reason: "'Neither' pairs with 'nor': neither the bus nor the train.",
    criterion: 'grammar',
  },
  {
    id: 'both-as-well-as',
    re: new RegExp(`\\bboth\\s+(?:the\\s+|my\\s+|our\\s+|their\\s+)?(?:${alt(PLURAL_NOUNS)}|people|men|women|governments|individuals)\\s+(?<x>as\\s+well\\s+as)\\b`, 'i'),
    fix: 'and',
    reason: "'Both' pairs with 'and': both children and adults.",
    criterion: 'grammar',
  },
  {
    id: 'not-only-inversion',
    re: /^["'“‘(]?(?<x>Not only\s+(?<np>(?:(?!(?:is|are|was|were|can|will|has|have|does|do|did|should|could|would)\b)[\w'’-]+\s+){1,3})(?<aux>is|are|was|were|can|will|has|have|does|do))\b(?=[^.!?]*\bbut\s+(?:it|they|he|she|we|you|this|there|I)\b)/i,
    fix: (m) => `Not only ${(m.groups?.aux ?? '').toLowerCase()} ${(m.groups?.np ?? '').trim()}`,
    reason: "When 'not only' starts a sentence, the verb comes before the subject: not only is cycling cheap, but ...",
    criterion: 'grammar',
  },
  {
    id: 'such-as-start',
    re: /^["'“‘(]?(?<x>Such as),/,
    fix: 'For example',
    reason: "'Such as' cannot start a sentence. Use 'For example,' instead.",
    criterion: 'grammar',
  },
  {
    id: 'beside-linker',
    re: /^["'“‘(]?(?<x>Beside),/,
    fix: 'Besides',
    reason: "As a linker meaning 'in addition', the word is 'Besides' (beside means 'next to').",
    criterion: 'lexical',
  },
  {
    id: 'double-negative',
    re: /\b(?:don['’]t|doesn['’]t|didn['’]t|can['’]t|couldn['’]t|won['’]t|wouldn['’]t|haven['’]t|hasn['’]t|do\s+not|does\s+not|did\s+not|cannot|can\s+not)\s+(?:(?:have|got|do|need|want|know|see|find|get|hear|eat|buy|like|own|use|tell|give|go|feel|watch|play|say|said|understand|mean)\s+)(?:to\s+[a-z]+\s+)?(?<x>nothing|nobody|no\s+one|nowhere|no(?=\s+(?!longer|more|matter|doubt|sooner|less|fewer|one|way|longer|better|worse|other|sense)[a-z]+))\b/i,
    fix: (_m, x) => ({ nothing: 'anything', nobody: 'anybody', 'no one': 'anyone', nowhere: 'anywhere', no: 'any' } as Record<string, string>)[x.toLowerCase().replace(/\s+/, ' ')] ?? x,
    reason: "English uses one negative per clause: I don't have any time, or I have no time.",
    criterion: 'grammar',
    when: ({ m }) => !/\b(?:say|said|mean|understand)\s+(?:to\s+[a-z]+\s+)?(?:nothing|nobody|no)/i.test(m[0]) || /\b(?:say|said)\s+nothing$/i.test(m[0]),
  },
  {
    id: 'in-my-opinion-i-think',
    re: /\b(?<x>in\s+my\s+(?:opinion|view|point of view),?\s+I\s+(?<v>think|believe|feel))\b/i,
    fix: (m) => `I ${m.groups?.v ?? 'think'}`,
    reason: "'In my opinion' and 'I think' say the same thing, so use one of them.",
    criterion: 'lexical',
  },

  /* ---------------------------------------------------------------- word choice */
  {
    id: 'according-to-me',
    re: /\b(?<x>according\s+to\s+(?:me|my\s+opinion|my\s+point\s+of\s+view))\b/i,
    fix: 'in my opinion',
    reason: "'According to' introduces someone else's view. For your own, say 'in my opinion' or 'I believe'.",
    criterion: 'lexical',
  },
  {
    id: 'as-per-me',
    re: /\b(?<x>as\s+per\s+(?:me|my\s+opinion))\b/i,
    fix: 'in my opinion',
    reason: "'As per' is office jargon and not used for opinions. Say 'in my opinion'.",
    criterion: 'lexical',
  },
  {
    id: 'in-my-point-of-view',
    re: /\b(?<x>in\s+my\s+point\s+of\s+view)\b/i,
    fix: 'from my point of view',
    reason: "The phrase is 'from my point of view' (or 'in my view').",
    criterion: 'lexical',
  },
  {
    id: 'in-the-other-hand',
    re: /\b(?<x>in\s+the\s+other\s+hand)\b/i,
    fix: 'on the other hand',
    reason: "The linker is 'on the other hand'.",
    criterion: 'lexical',
  },
  {
    id: 'for-example-like',
    re: /\b(?:for\s+example|for\s+instance|such\s+as)\s+(?<x>like)\b/i,
    fix: '',
    reason: "'For example' and 'like' do the same job, so use only one of them.",
    criterion: 'lexical',
  },
  {
    id: 'firstly-of-all',
    re: /\b(?<x>firstly\s+of\s+all)\b/i,
    fix: 'first of all',
    reason: "Say 'first of all' or 'firstly', not both.",
    criterion: 'lexical',
  },
  {
    id: 'till-now',
    re: /\b(?<x>till\s+now)\b/i,
    fix: 'so far',
    reason: "'Till now' is informal. In an essay or formal letter, write 'so far' or 'until now'.",
    criterion: 'lexical',
    formal: true,
  },
  {
    id: 'do-a-mistake',
    re: /\b(?:I|you|we|they|he|she|people|students|learners|children|to|often|always|never|sometimes|usually|also|will|would|can|could|may|might|should|must|n['’]t|not)\s+(?<x>(?<v>do|does|did|doing|done)\s+(?<o>(?:a|many|some|the same|a lot of|lots of|several|any|fewer|more|silly|small|big|serious|careless)\s+mistakes?|mistakes))\b/i,
    fix: (m) => {
      const v = (m.groups?.v ?? 'do').toLowerCase();
      const make: Record<string, string> = { do: 'make', does: 'makes', did: 'made', doing: 'making', done: 'made' };
      return `${make[v] ?? 'make'} ${m.groups?.o ?? 'a mistake'}`;
    },
    reason: "We make mistakes, we do not do them.",
    criterion: 'lexical',
  },
  {
    id: 'make-homework',
    re: new RegExp(`\\b(?<x>(?<v>make|makes|made|making)\\s+(?<o>(?:my|our|their|his|her|your|the)\\s+)?homework)${OBJECT_ENDS}`, 'i'),
    fix: (m) => `${({ make: 'do', makes: 'does', made: 'did', making: 'doing' } as Record<string, string>)[(m.groups?.v ?? 'make').toLowerCase()] ?? 'do'} ${m.groups?.o ?? ''}homework`,
    reason: 'We do homework; we do not make it.',
    criterion: 'lexical',
  },
  {
    id: 'make-a-photo',
    re: new RegExp(`\\b(?<x>(?<v>make|makes|made|making)\\s+(?<o>(?:a\\s+|some\\s+|many\\s+|lots\\s+of\\s+|a\\s+lot\\s+of\\s+)?(?:photos?|photographs?)))${OBJECT_ENDS}`, 'i'),
    fix: (m) => `${({ make: 'take', makes: 'takes', made: 'took', making: 'taking' } as Record<string, string>)[(m.groups?.v ?? 'make').toLowerCase()] ?? 'take'} ${m.groups?.o ?? ''}`,
    reason: 'We take photos; we do not make them.',
    criterion: 'lexical',
  },
  {
    id: 'do-a-party',
    re: /\b(?<x>(?<v>do|does|did|doing|make|makes|made|making)\s+a\s+party)\b/i,
    fix: (m) => `${({ do: 'have', does: 'has', did: 'had', doing: 'having', make: 'have', makes: 'has', made: 'had', making: 'having' } as Record<string, string>)[(m.groups?.v ?? 'do').toLowerCase()] ?? 'have'} a party`,
    reason: "We have (or throw) a party.",
    criterion: 'lexical',
  },
  {
    id: 'say-a-lie',
    re: new RegExp(`\\b(?<x>(?<v>say|says|said|saying)\\s+(?<o>a\\s+lie|lies|the\\s+truth))${OBJECT_ENDS}`, 'i'),
    fix: (m) => `${({ say: 'tell', says: 'tells', said: 'told', saying: 'telling' } as Record<string, string>)[(m.groups?.v ?? 'say').toLowerCase()] ?? 'tell'} ${m.groups?.o ?? ''}`,
    reason: 'We tell lies and tell the truth; we do not say them.',
    criterion: 'lexical',
  },
  {
    id: 'do-a-crime',
    re: new RegExp(`\\b(?<x>(?<v>do|does|did|doing|done)\\s+(?<o>a\\s+crime|crimes))${OBJECT_ENDS}`, 'i'),
    fix: (m) => `${({ do: 'commit', does: 'commits', did: 'committed', doing: 'committing', done: 'committed' } as Record<string, string>)[(m.groups?.v ?? 'do').toLowerCase()] ?? 'commit'} ${m.groups?.o ?? 'a crime'}`,
    reason: "The verb that goes with 'crime' is 'commit': commit a crime.",
    criterion: 'lexical',
  },
  {
    id: 'open-the-light',
    re: new RegExp(`\\b(?<x>(?<v>open|opens|opened|opening|close|closes|closed|closing)\\s+the\\s+(?<o>light|lights|TV|television|fan|radio))${OBJECT_ENDS}`, 'i'),
    fix: (m) => {
      const v = (m.groups?.v ?? '').toLowerCase();
      const turn = /ed$/.test(v) ? 'turned' : /ing$/.test(v) ? 'turning' : /s$/.test(v) ? 'turns' : 'turn';
      return `${turn} ${/^open/.test(v) ? 'on' : 'off'} the ${m.groups?.o ?? 'light'}`;
    },
    reason: 'We turn lights and machines on or off; we open and close doors and windows.',
    criterion: 'lexical',
  },
  {
    id: 'thanks-god',
    re: /\b(?<x>thanks\s+god)\b/i,
    fix: 'thank God',
    reason: "The expression is 'Thank God'.",
    criterion: 'lexical',
  },
  {
    id: 'irregardless',
    re: /\b(?<x>irregardless)\b/i,
    fix: 'regardless',
    reason: "'Irregardless' is not standard English. Use 'regardless'.",
    criterion: 'lexical',
  },
  {
    id: 'nature-generic',
    re: /(?<=\b(?:protect|protects|protecting|protected|enjoy|enjoys|enjoying|love|loves|destroy|destroys|destroying|destroyed|harm|harms|harming|damage|damages|damaging|save|saving|explore|exploring|respect|respecting|admire|appreciate|appreciating|in|into|with|from|about|near)\s+)(?<x>the\s+nature)(?=\s*[.,;!?)]|\s*$|\s+(?:and|or|but|because|so|more|every|whenever|when|today|nowadays)\b)/i,
    fix: 'nature',
    reason: "In its general meaning, 'nature' takes no 'the': protect nature, spend time in nature.",
    criterion: 'grammar',
  },
  {
    id: 'society-generic',
    re: /(?<=\b(?:benefit|benefits|benefiting|serve|serves|serving|contribute to|contributes to|contributing to|for)\s+)(?<x>the\s+society)(?=\s*[.,;!?)]|\s*$|\s+(?:and|or|but|because|so|as a whole|today|nowadays)\b)/i,
    fix: 'society',
    reason: "In its general meaning, 'society' takes no 'the': good for society, contribute to society.",
    criterion: 'grammar',
  },
  {
    id: 'the-abstract-start',
    re: /^["'“‘(]?(?<x>The\s+(?<n>education|nature|poverty|unemployment|happiness|honesty))\s+(?=(?:is|plays|has|can|should|helps|gives|makes|brings|teaches)\b)/,
    fix: (m) => {
      const n = m.groups?.n ?? '';
      return n.charAt(0).toUpperCase() + n.slice(1);
    },
    reason: "In a general statement, abstract nouns such as education take no 'the': Education is ...",
    criterion: 'grammar',
  },

  /* ---------------------------------------------------------------- writing only: spelling and capitals */
  {
    id: 'now-a-days',
    re: /\b(?<x>now[\s-]a[\s-]days)\b/i,
    fix: 'nowadays',
    reason: "'Nowadays' is one word.",
    criterion: 'lexical',
    written: true,
  },
  {
    id: 'could-of',
    re: /\b(?<m>could|should|would|must|might)\s+(?<x>of)\s+(?=[a-z]+(?:ed|en|ne|wn|un)\b|been\b|had\b|made\b|done\b|gone\b|seen\b|known\b)/i,
    fix: 'have',
    reason: "It sounds like 'could of', but it is written 'could have' (could've).",
    criterion: 'grammar',
    written: true,
  },
  {
    id: 'than-then',
    re: new RegExp(`\\b(?:more|less|better|worse|rather|${COMPARATIVES}|fewer|older|younger)\\s+(?<x>then)\\s+(?=(?:the|a|an|before|ever|any|I|we|they|he|she|my|our|their|those|these|men|women|people|other|\\d))`, 'i'),
    fix: 'than',
    reason: "Comparisons use 'than' (taller than); 'then' means 'next' or 'at that time'.",
    criterion: 'lexical',
    written: true,
  },
  {
    id: 'their-is',
    re: /\b(?<x>their)\s+(?=(?:is|are|was|were|will\s+be|has\s+been|have\s+been)\b)/i,
    fix: (_m, x) => (x === 'Their' ? 'There' : 'there'),
    reason: "'There is' / 'there are' says something exists; 'their' means 'belonging to them'.",
    criterion: 'lexical',
    written: true,
  },
  {
    id: 'there-own',
    re: /\b(?<x>there)\s+(?=own\b)/i,
    fix: (_m, x) => (x === 'There' ? 'Their' : 'their'),
    reason: "'Their own' (belonging to them) is spelled 'their'.",
    criterion: 'lexical',
    written: true,
  },
  {
    id: 'its-own',
    re: /\b(?<x>it['’]s)\s+(?=own\b)/i,
    fix: (_m, x) => (x.startsWith('I') ? 'Its' : 'its'),
    reason: "'It's' means 'it is'. For 'belonging to it', write 'its' (no apostrophe): its own.",
    criterion: 'grammar',
    written: true,
  },
  {
    id: 'advice-verb',
    re: /\b(?:I|we|would|to|strongly|doctors|experts|they)\s+(?<x>advice)\s+(?=(?:you|them|him|her|people|students|everyone|parents|me|us|that|against)\b)/i,
    fix: 'advise',
    reason: "The verb is 'advise' (with s); 'advice' is the noun.",
    criterion: 'lexical',
    written: true,
  },
  {
    id: 'affect-noun',
    re: /\b(?:a|an|the|negative|positive|big|huge|great|significant|harmful|major|serious|little|no|any|side|adverse|strong|direct|lasting|profound)\s+(?<x>affects?)\s+(?=(?:on|of)\b)/i,
    fix: (_m, x) => x.replace(/^a/i, (c) => (c === 'A' ? 'E' : 'e')),
    reason: "The noun is 'effect' (an effect on); 'affect' is the verb.",
    criterion: 'lexical',
    written: true,
  },
  {
    id: 'everyday-adverb',
    re: /\b(?<x>everyday)(?=\s*[.;!?]|\s*$|\s+(?:but|so|because|for|in|at|to|after|before|with|until|since)\b)/i,
    fix: (_m, x) => (x.startsWith('E') ? 'Every day' : 'every day'),
    reason: "'Every day' (two words) means each day; 'everyday' is an adjective: everyday life.",
    criterion: 'lexical',
    written: true,
    // "more everyday", "is everyday": the adjective used after a verb.
    when: ({ before }) => !/\b(?:more|most|very|so|too|quite|rather|fairly|less|is|are|was|were|be|been|seem|seems|feel|feels|sound|sounds|look|looks|become|becomes)\s+$/i.test(before),
  },
  {
    id: 'lowercase-i',
    re: /(?<![\w(.'’-])(?<x>i)(?=['’](?:m|ve|ll|d)\b|\s+(?:am|was|have|had|think|believe|will|would|can|could|do|did|don['’]t|didn['’]t|can['’]t|feel|felt|like|love|want|went|live|work|study|agree|disagree|guess|mean|know|knew|really|also|always|never|usually|often|just|hope|prefer|need|got|go|saw|remember|enjoy|should|must|may|might|still|was|started|decided|found|made|spent|met|learned|learnt|visited|thought)\b)/,
    fix: 'I',
    reason: "The pronoun 'I' is always a capital letter.",
    criterion: 'grammar',
    written: true,
    when: ({ before }) => !/\b(?:part|section|type|step|question|appendix|chapter|figure|item|option|stage|heading|paragraph|letter|the|an|a|to)\s+$/i.test(before),
  },
  {
    id: 'sentence-capital',
    re: /^(?<x>[a-z])(?=[a-z]*\b)/,
    fix: (_m, x) => x.toUpperCase(),
    reason: 'A sentence starts with a capital letter.',
    criterion: 'grammar',
    written: true,
    // Only after a full stop, question mark or exclamation mark: not after an ellipsis, a colon or an
    // abbreviation or initials ("U.S.", "J. K.").
    when: ({ previous }) =>
      /(?:^|[^.])[.!?]\s+$/.test(previous) && !/\.\.\.\s*$|…\s*$/.test(previous) && !/(?:^|[\s(])(?:[A-Za-z]\.){1,3}\s+$/.test(previous),
  },
];

/* ------------------------------------------------------------------ sentences */

interface SentenceSpan {
  start: number;
  end: number;
}

const NEVER_ENDS = /\b(?:e\.g|i\.e|vs|mr|mrs|ms|dr|prof|cf|approx|incl|st|no|etc|a\.m|p\.m)\.$/i;

/** Sentences with offsets, split the way `splitSentences` splits them (one paragraph at a time). */
export function sentenceSpans(text: string): SentenceSpan[] {
  const out: SentenceSpan[] = [];
  for (const p of paragraphSpans(text)) {
    let start = p.start;
    const re = /[.!?]+["'’”)]*(?=\s+|$)/g;
    const slice = text.slice(p.start, p.end);
    for (const m of slice.matchAll(re)) {
      const end = p.start + m.index + m[0].length;
      const candidate = text.slice(start, end);
      if (m[0] === '.' && NEVER_ENDS.test(candidate) && !/^\s*\p{Lu}/u.test(text.slice(end, p.end)) ) continue;
      if (m[0] === '.' && /\b(?:e\.g|i\.e|mr|mrs|ms|dr|prof|cf|vs)\.$/i.test(candidate)) continue;
      if (/[?!]["'’”]/.test(m[0]) && !/^\s*["'“‘(]?[\p{Lu}\d]/u.test(text.slice(end, p.end))) continue;
      push(out, text, start, end);
      start = end;
    }
    push(out, text, start, p.end);
  }
  return out;
}

function push(out: SentenceSpan[], text: string, from: number, to: number) {
  const raw = text.slice(from, to);
  const lead = raw.length - raw.trimStart().length;
  const trimmed = raw.trim();
  if (trimmed) out.push({ start: from + lead, end: from + lead + trimmed.length });
}

/** Long unpunctuated transcripts: show about this many words either side of a slip. */
const WINDOW_WORDS = 12;
const LONG_SENTENCE_WORDS = 45;

function windowAround(text: string, s: SentenceSpan, at: number, to: number): LanguageErrorSentence {
  const { start, end } = windowSpan(text, s, at, to);
  return { start, end, text: text.slice(start, end), clippedStart: start > s.start, clippedEnd: end < s.end };
}

function windowSpan(text: string, s: SentenceSpan, at: number, to: number): { start: number; end: number } {
  const words = text.slice(s.start, s.end).split(/\s+/).length;
  if (words <= LONG_SENTENCE_WORDS) return { start: s.start, end: s.end };
  let start = at;
  let count = 0;
  while (start > s.start && count <= WINDOW_WORDS) {
    start -= 1;
    if (/\s/.test(text[start] ?? '') && !/\s/.test(text[start + 1] ?? '')) count += 1;
  }
  if (start > s.start) start += 1;
  let end = to;
  count = 0;
  while (end < s.end && count <= WINDOW_WORDS) {
    if (/\s/.test(text[end] ?? '') && !/\s/.test(text[end - 1] ?? '')) count += 1;
    end += 1;
  }
  if (end < s.end) end -= 1;
  return { start, end };
}

/* ------------------------------------------------------------------ the checker */

const COMPILED = LANGUAGE_RULES.map((rule) => ({ rule, re: new RegExp(rule.re.source, `${rule.re.flags.replace(/[gd]/g, '')}gd`) }));

/**
 * Common grammar and word-choice slips, in text order. Offsets refer to `text` exactly as given. Never throws;
 * overlapping hits keep the earlier (then the longer) one.
 */
export function findLanguageErrors(text: string, opts: LanguageErrorOptions = {}): LanguageError[] {
  if (typeof text !== 'string' || !text.trim()) return [];
  const spoken = opts.spoken ?? false;
  const wordForms = opts.wordForms ?? spoken;
  // Quoted speech and titles are not the writer's own words.
  const plain = maskQuotations(text);
  const found: LanguageError[] = [];
  for (const s of sentenceSpans(text)) {
    const sentence = plain.slice(s.start, s.end);
    for (const { rule, re } of COMPILED) {
      if (spoken && (rule.written || rule.formal)) continue;
      if (opts.informal && rule.formal) continue;
      if (rule.wordForm && !wordForms) continue;
      re.lastIndex = 0;
      for (let m = re.exec(sentence); m; m = re.exec(sentence)) {
        if (m[0].length === 0) {
          re.lastIndex += 1;
          continue;
        }
        const span = m.indices?.groups?.x ?? m.indices?.[0];
        if (!span) continue;
        const [from, to] = span;
        if (rule.when && !rule.when({ before: sentence.slice(0, m.index), previous: text.slice(Math.max(0, s.start - 12), s.start), m })) continue;
        const marked = sentence.slice(from, to);
        if (!marked.trim() || marked.includes('\u2060')) continue;
        const rawFix = typeof rule.fix === 'function' ? rule.fix(m, marked) : rule.fix;
        const fix = capitaliseLike(marked, rawFix.replace(/\s+/g, ' ').trim(), /^[\s"'“‘(]*$/.test(sentence.slice(0, from)));
        if (fix === marked) continue;
        const start = s.start + from;
        const end = s.start + to;
        found.push({
          id: rule.id,
          start,
          end,
          found: text.slice(start, end),
          fix,
          reason: typeof rule.reason === 'function' ? rule.reason(m, marked) : rule.reason,
          criterion: rule.criterion,
          sentence: windowAround(text, s, start, end),
        });
      }
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const out: LanguageError[] = [];
  let reach = -1;
  for (const e of found) {
    if (e.start < reach) continue;
    out.push(e);
    reach = e.end;
  }
  return out;
}

/** Errors grouped by the sentence they are in, in text order. Overlapping transcript windows are merged. */
export function groupErrorsBySentence(errors: readonly LanguageError[]): SentenceGroup[] {
  const groups: SentenceGroup[] = [];
  for (const e of [...errors].sort((a, b) => a.start - b.start)) {
    const last = groups[groups.length - 1];
    if (last && e.sentence.start < last.end) {
      if (e.sentence.end > last.end) {
        last.text += e.sentence.text.slice(last.end - e.sentence.start);
        last.end = e.sentence.end;
        last.clippedEnd = e.sentence.clippedEnd;
      }
      last.errors.push(e);
      continue;
    }
    const { start, end, text, clippedStart, clippedEnd } = e.sentence;
    groups.push({ start, end, text, clippedStart, clippedEnd, errors: [e] });
  }
  return groups;
}
