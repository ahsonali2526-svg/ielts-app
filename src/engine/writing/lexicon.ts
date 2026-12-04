/**
 * Small built-in word lists behind analyzeWriting. They are deliberately short and conservative: the checker
 * should flag things a teacher would agree with, not guess.
 */
import type { LinkerFunction } from './types';

export const LINKER_LABELS: Record<LinkerFunction, string> = {
  addition: 'Adding ideas',
  contrast: 'Contrast',
  cause: 'Cause and result',
  example: 'Examples',
  sequence: 'Sequence',
  comparison: 'Comparison',
  summary: 'Summing up',
};

export interface LinkerDef {
  phrase: string;
  fn: LinkerFunction;
  /** Counted only at the start of a sentence ("Then," "First,"), where the word is clearly a linker. */
  initialOnly?: boolean;
  /** Counted at the start of a sentence or straight after a comma (", so", ", yet"). */
  afterComma?: boolean;
  /** A sentence adverbial: counts towards "sentence-initial stacking" when it opens a sentence. */
  adverbial?: boolean;
  /** Joins clauses inside a sentence; overuse starts at four rather than three. */
  conjunction?: boolean;
}

const A = (phrase: string, fn: LinkerFunction, extra: Partial<LinkerDef> = {}): LinkerDef => ({ phrase, fn, adverbial: true, ...extra });
const C = (phrase: string, fn: LinkerFunction, extra: Partial<LinkerDef> = {}): LinkerDef => ({ phrase, fn, conjunction: true, ...extra });

export const LINKERS: readonly LinkerDef[] = [
  // adding
  A('in addition', 'addition'), A('moreover', 'addition'), A('furthermore', 'addition'), A('additionally', 'addition'),
  A('what is more', 'addition'), A('on top of that', 'addition'), A('besides', 'addition', { initialOnly: true }),
  A('also', 'addition', { conjunction: true }), C('as well as', 'addition'), C('not only', 'addition'),
  // contrast
  A('however', 'contrast'), A('on the other hand', 'contrast'), A('nevertheless', 'contrast'), A('nonetheless', 'contrast'),
  A('in contrast', 'contrast'), A('by contrast', 'contrast'), A('conversely', 'contrast'), A('even so', 'contrast'),
  A('admittedly', 'contrast'), A('on the contrary', 'contrast'), A('but', 'contrast', { initialOnly: true }),
  // After a comma "yet" and "so" join two clauses like "but" and "and": natural three times in an essay.
  A('yet', 'contrast', { afterComma: true, conjunction: true }), C('although', 'contrast'), C('even though', 'contrast'), C('whereas', 'contrast'),
  C('while', 'contrast'), C('despite', 'contrast'), C('in spite of', 'contrast'),
  // cause and result
  A('therefore', 'cause'), A('thus', 'cause'), A('hence', 'cause'), A('consequently', 'cause'), A('as a result', 'cause'),
  A('as a consequence', 'cause'), A('for this reason', 'cause'), A('accordingly', 'cause'), A('so', 'cause', { afterComma: true, conjunction: true }),
  C('because', 'cause'), C('due to', 'cause'), C('owing to', 'cause'), C('this means that', 'cause'), C('which means that', 'cause'),
  // examples
  A('for example', 'example'), A('for instance', 'example'), A('in particular', 'example'), A('to illustrate', 'example'),
  A('notably', 'example'), C('such as', 'example'), C('namely', 'example'), C('a case in point', 'example'),
  // sequence
  A('first of all', 'sequence'), A('to begin with', 'sequence'), A('firstly', 'sequence'), A('secondly', 'sequence'),
  A('thirdly', 'sequence'), A('finally', 'sequence'), A('lastly', 'sequence'), A('last but not least', 'sequence'),
  A('first', 'sequence', { initialOnly: true }), A('second', 'sequence', { initialOnly: true }), A('then', 'sequence', { initialOnly: true }),
  A('next', 'sequence', { initialOnly: true }), A('subsequently', 'sequence'), A('after that', 'sequence', { initialOnly: true }),
  A('afterwards', 'sequence'), A('following this', 'sequence'), A('meanwhile', 'sequence'), A('eventually', 'sequence'),
  A('initially', 'sequence'),
  // comparison
  A('similarly', 'comparison'), A('likewise', 'comparison'), A('in the same way', 'comparison'), A('by comparison', 'comparison'),
  A('in comparison', 'comparison'), A('equally', 'comparison', { initialOnly: true }), C('compared with', 'comparison'),
  C('compared to', 'comparison'),
  // summing up
  A('in conclusion', 'summary'), A('to conclude', 'summary'), A('to sum up', 'summary'), A('in summary', 'summary'),
  A('to summarise', 'summary'), A('to summarize', 'summary'), A('in short', 'summary'), A('all in all', 'summary'),
  A('on balance', 'summary'), A('overall', 'summary'), A('in brief', 'summary'),
];

/** Function words and very general verbs: ignored when looking for repeated content words. */
export const STOP_WORDS = new Set(
  (
    'a an the and or but if so as at by for from in into of off on onto out over to up with without within about above after again ' +
    'against all almost also although always am among any are around because been before being below between both can cannot could ' +
    'did do does doing done down during each either else enough even ever every few first further had has have having he her here ' +
    'hers herself him himself his how however i into is it its itself just least less let like made make makes making many may me might ' +
    'more most much must my myself near need needs never no nor not now of often once one only other others our ours ourselves own ' +
    'per perhaps quite rather really same second several shall she should since some something such than that the their theirs them ' +
    'themselves then there these they thing things this those though through thus till too two under until upon us very was we were ' +
    'what whatever when where whereas whether which while who whom whose why will with would yet you your yours yourself also get gets ' +
    'got go goes going went way ways well s t can\'t don\'t isn\'t it\'s i\'m dear yours faithfully sincerely regards best wishes ' +
    'firstly secondly finally moreover furthermore therefore example instance addition conclusion overall'
  ).split(/\s+/),
);

/** Stock phrases that examiners recognise at once (memorised language is named in the Band 4 vocabulary descriptor). */
export const CLICHES: readonly string[] = [
  "in today's modern world", "in today's world", 'in this day and age', 'every coin has two sides', 'two sides of the same coin',
  'a hotly debated topic', 'a hotly debated issue', 'hotly debated', 'it is a well-known fact', 'it is a well known fact',
  'since time immemorial', 'since the dawn of time', 'in a nutshell', 'last but not least', 'first and foremost',
  'it goes without saying', 'there is no denying that', 'it is universally acknowledged', 'a double-edged sword',
  'with the development of society', 'with the rapid development of', 'the world has become a global village',
  'a global village', 'a burning issue', 'at the end of the day', 'as the saying goes', 'each and every',
  'plays a vital role in our lives', 'plays a vital role in our daily lives', 'has both advantages and disadvantages',
  'has its own advantages and disadvantages', 'this essay will discuss', 'the pros and cons', 'to cut a long story short',
  'nowadays, more and more', 'more and more people', 'in the modern era', 'from time to time',
];

/** Common misspellings found in learner essays (wrong -> right). Short on purpose: no false alarms. */
export const MISSPELLINGS: Readonly<Record<string, string>> = {
  accomodation: 'accommodation', acommodation: 'accommodation', goverment: 'government', goverments: 'governments',
  enviroment: 'environment', enviromental: 'environmental', definately: 'definitely', neccessary: 'necessary',
  necesary: 'necessary', begining: 'beginning', beleive: 'believe', recieve: 'receive', acheive: 'achieve',
  acheivement: 'achievement', seperate: 'separate', occurence: 'occurrence', reccomend: 'recommend', recomend: 'recommend',
  sucessful: 'successful', successfull: 'successful', untill: 'until', wich: 'which', becouse: 'because', beacuse: 'because',
  diffrent: 'different', foriegn: 'foreign', knowlege: 'knowledge', oppurtunity: 'opportunity', oportunity: 'opportunity',
  particulary: 'particularly', poeple: 'people', peopel: 'people', sociaty: 'society', tecnology: 'technology',
  technolgy: 'technology', developement: 'development', advertisment: 'advertisement', arguement: 'argument',
  beatiful: 'beautiful', buisness: 'business', bussiness: 'business', commitee: 'committee', completly: 'completely',
  convinient: 'convenient', embarass: 'embarrass', expecially: 'especially', exagerate: 'exaggerate', existance: 'existence',
  familar: 'familiar', finaly: 'finally', immediatly: 'immediately', independant: 'independent', intrest: 'interest',
  libary: 'library', occasionaly: 'occasionally', parliment: 'parliament', posession: 'possession', priviledge: 'privilege',
  proffesional: 'professional', pronounciation: 'pronunciation', realy: 'really', responsability: 'responsibility',
  restaraunt: 'restaurant', rythm: 'rhythm', shedule: 'schedule', sience: 'science', suprise: 'surprise',
  tommorow: 'tomorrow', tomorow: 'tomorrow', truely: 'truly', unfortunatly: 'unfortunately', usualy: 'usually',
  wheather: 'weather', writting: 'writing', writen: 'written', thier: 'their', alot: 'a lot', infact: 'in fact',
  eachother: 'each other', everytime: 'every time', studing: 'studying', worring: 'worrying', comming: 'coming',
  ofcourse: 'of course', percentange: 'percentage', aproximately: 'approximately', approximatly: 'approximately',
  significally: 'significantly', grammer: 'grammar', adress: 'address', wether: 'whether', alltogether: 'altogether',
};

/** Uncountable nouns that learners often make plural. */
export const UNCOUNTABLE_PLURALS: Readonly<Record<string, string>> = {
  informations: 'information', advices: 'advice', knowledges: 'knowledge', equipments: 'equipment',
  furnitures: 'furniture', evidences: 'evidence', homeworks: 'homework', luggages: 'luggage', baggages: 'baggage',
  vocabularies: 'vocabulary', feedbacks: 'feedback', machineries: 'machinery', traffics: 'traffic',
  pollutions: 'pollution', sceneries: 'scenery', jewelleries: 'jewellery', childrens: 'children',
};

export interface InformalDef {
  pattern: RegExp;
  kind: 'slang' | 'vague';
  label: string;
  instead: string;
}

/** Spoken or vague words that weaken an essay, a report or a formal letter. */
export const INFORMAL_WORDS: readonly InformalDef[] = [
  { pattern: /\b(?:gonna|wanna|gotta|kinda|sorta|dunno|ain['’]t)\b/gi, kind: 'slang', label: 'Spoken forms', instead: 'going to, want to, have to' },
  { pattern: /\bkids?\b/gi, kind: 'slang', label: '"Kids"', instead: 'children, young people' },
  { pattern: /\bguys\b/gi, kind: 'slang', label: '"Guys"', instead: 'people' },
  { pattern: /\b(?:ok|okay|awesome|stuff)\b/gi, kind: 'slang', label: 'Chatty words', instead: 'acceptable, excellent, items' },
  { pattern: /\b(?:u|ur|thx|pls|b4)\b/g, kind: 'slang', label: 'Text-speak', instead: 'you, your, thanks, please' },
  { pattern: /\b(?:a lot of|lots of|loads of|tons of)\b/gi, kind: 'vague', label: '"A lot of"', instead: 'many, much, a large number of, a great deal of' },
  { pattern: /\betc\b\.?|\band so on\b/gi, kind: 'vague', label: '"Etc." and "and so on"', instead: 'name the examples, or use "such as"' },
];

/** Hedging and qualifying language: a sign of careful, academic generalisation. */
export const HEDGES: readonly string[] = [
  'may', 'might', 'tend to', 'tends to', 'tended to', 'likely', 'unlikely', 'arguably', 'perhaps', 'possibly', 'probably',
  'in general', 'generally', 'in most cases', 'to some extent', 'to a certain extent', 'to a large extent', 'it could be argued',
  'appears to', 'appear to', 'seems to', 'seem to', 'largely', 'in many cases', 'often', 'usually', 'relatively',
];

/** Words that start a subordinate or relative clause: a rough marker of complex sentences. */
export const SUBORDINATORS =
  /\b(?:although|though|because|unless|if|when|whenever|while|whereas|which|who|whom|whose|where|that|so that|even if|as long as|provided that|once|until|in order to|despite|since|(?:before|after|by|without) [a-z]+ing)\b|,\s+[a-z]+ing\b/i;

/** Common irregular past participles, for the passive estimate. */
export const IRREGULAR_PARTICIPLES = new Set(
  (
    'built made done given taken seen known shown grown sold bought brought thought taught caught found held kept left lost paid put ' +
    'read run said sent set spent told understood won written driven eaten fallen forgotten hidden chosen spoken stolen worn thrown ' +
    'drawn cut hit hurt let shut spread beaten begun broken frozen ridden risen shaken torn born fed led meant met sought shot struck ' +
    'laid dealt fought bound ground hung lit spun stood stuck sworn overtaken undertaken withdrawn undergone'
  ).split(/\s+/),
);

/** -ed words that are almost always adjectives after "be" ("is interested"), excluded from the passive estimate. */
export const ED_ADJECTIVES = new Set(
  'interested worried tired bored excited pleased delighted disappointed surprised amazed annoyed frustrated satisfied scared frightened married used supposed determined embarrassed confused'.split(
    ' ',
  ),
);

/** Task 1 overview signals. */
export const OVERVIEW_SIGNALS =
  /^\s*(?:as a whole|broadly),|\b(?:overall|in general|generally speaking|broadly speaking|in broad terms|on the whole|(?:taken|seen|looked at|viewed) as a whole|at first glance|it is (?:clear|evident|noticeable|apparent|striking) (?:that|from)|it can be seen that|the (?:most |main |key |clearest )?(?:striking|notable|noticeable|significant|obvious|important|key|main|clear|overall) (?:feature|point|trend|change|difference|pattern|development|contrast)s?|in summary|to summari[sz]e|in brief|what stands out)\b/i;

/** Task 2 position signals. */
export const POSITION_SIGNALS =
  /\b(?:i (?:strongly |largely |partly |partially |completely |totally |fully |firmly |would |do |certainly |personally )?(?:agree|disagree|believe|think|feel|support|oppose|argue|contend|maintain|consider|regard|prefer)|i (?:do not|don['’]t|would not|wouldn['’]t) (?:agree|believe|think|support|accept)|i take (?:a|the) [a-z]+(?: [a-z]+)? view|in my (?:opinion|view)|my (?:own )?(?:view|opinion|position|belief|feeling) (?:is|lies|remains|would be)\b|to my mind|from my (?:perspective|point of view)|seems? to me|as far as i am concerned|i am (?:firmly |strongly |fully )?(?:convinced|of the (?:opinion|view)|in favour|against)|this essay (?:will )?argues?|i would (?:say|suggest|recommend)|outweighs?|are outweighed by|is outweighed by)\b/i;

export const CONCLUSION_SIGNALS =
  /\b(?:in conclusion|to conclude|to sum up|in summary|to summari[sz]e|in short|all in all|on balance|overall|in brief|on the whole|taken as a whole|all things considered|taking everything into account|for (?:these|all these|the reasons above|the above) reasons|ultimately|in the end|in my view,? then|therefore,? i)\b/i;

export const EXAMPLE_SIGNALS =
  /\b(?:for example|for instance|such as|e\.g\.|to illustrate|a case in point|in my country|in my experience|when i was|a good example|a clear example|take the example of)\b/gi;

export const GENERALISATIONS = /\b(?:everyone|everybody|no one|nobody|everything|always|never|all people|every person|everywhere)\b/gi;

export const COMPARISON_SIGNALS =
  /\b(?:than|whereas|compared (?:with|to)|in contrast|by contrast|the (?:highest|lowest|largest|smallest|biggest|greatest|most|least)|twice|double|three times|half as|as (?:much|many|high|low|large|small) as|similarly|respectively)\b/gi;

/** Generic essay openings that say nothing about the question. */
export const GENERIC_OPENERS = /^(?:nowadays|these days|in recent years|in today['’]s (?:world|society)|in the modern (?:world|era)|today)\b/i;

/** Everyday words that often stand in for a more precise choice. */
export const PLAIN_WORDS: readonly string[] = ['very', 'really', 'big', 'good', 'bad', 'nice', 'thing', 'things', 'get', 'got'];

/** Questions that ask for the writer's opinion (Task 2). */
export const OPINION_PROMPT = /\b(?:agree or disagree|your (?:own )?opinion|your view|do you think|positive or negative|outweigh|which do you (?:prefer|think)|is this a (?:good|positive|negative)|to what extent)\b/i;

export const PURPOSE_SIGNALS =
  /\b(?:i am writing|i['’]m writing|i write to|i would (?:very much |really |also )?like to|i['’]d (?:very much |really |also )?(?:like|love) to|i wanted to|i want to|i wish to|i am (?:contacting|getting in touch)|i['’]m getting in touch|i regret to (?:inform|tell|say)|i am (?:very |so |really |truly )?(?:pleased|delighted|sorry) to|i hope you (?:don['’]t|do not|won['’]t|will not) mind (?:me|my) writing|just to let you know|i thought i(?:['’]d| would)|the reason (?:i am|i['’]m) writing|i must|thank(?:s| you)(?: so much| very much| again)? for|could you|would you (?:be able|mind|like)|i was wondering|why don['’]t you|do you fancy|how would you like|come (?:and|to) (?:stay|visit|spend|see)|guess what|i['’]ve got (?:some )?(?:news|a favour)|i have (?:some )?(?:news|a favour))\b/i;

/**
 * A letter to a friend often gives its reason as congratulations, an apology, thanks, news, a plan or a favour
 * rather than "I am writing to ...". Used only for the informal register.
 */
export const PURPOSE_SIGNALS_INFORMAL =
  /\b(?:congratulations|congrats|sorry|apologi[sz]e|apology|favour|news|invite|invitation|plans?|ideas|here are|here['’]s|i (?:really )?hope you['’]ll|i['’]d love|would love|fancy|can['’]t wait)\b/i;

export const GREETING_FORMAL = /^(?:dear\s+(?:sir|madam|sirs|sir or madam|sir\/madam|madam or sir|manager|editor|hiring manager|[a-z]+ team|customer services?)\b|to whom it may concern)/i;
export const GREETING_SEMI = /^dear\s+(?:mr|mrs|ms|miss|mx|dr|prof|professor)\.?\s+\S+/i;
export const GREETING_ANY = /^(?:dear|hi|hello|hey|to whom it may concern)\b/i;

export const SIGNOFF =
  /^(?:with\s+)?(?:yours\s+(?:faithfully|sincerely|truly|ever)|(?:kind|best|warm|warmest|many)\s+(?:regards|wishes|thanks)|regards|best|all\s+the\s+best|(?:lots\s+of\s+|much\s+|all\s+my\s+)?love|take\s+care|see\s+you(?:\s+soon)?|cheers|speak\s+soon|talk\s+soon|thanks(?:\s+again)?|thank\s+you|hugs|bye(?:\s+for\s+now)?|until\s+then|warmly|yours)\b[\s,.!]*$/i;

export const SIGNOFF_FORMAL = /^yours\s+faithfully/i;
export const SIGNOFF_SEMI = /^(?:with\s+)?(?:yours\s+sincerely|yours\s+truly|(?:kind|best|warm|warmest)\s+regards|regards|many\s+thanks|thank\s+you)/i;
export const SIGNOFF_INFORMAL_STRONG = /^(?:with\s+)?(?:(?:lots\s+of\s+|much\s+|all\s+my\s+)?love|cheers|see\s+you|take\s+care|hugs|bye|talk\s+soon|speak\s+soon)/i;
