/**
 * Turns measured signals into a per-criterion checklist, up to six prioritised suggestions and a few strengths.
 * Copy is friendly and specific: every line says what was found and what to try.
 */
import type { AnalysisCore } from './analyze';
import { BUSY_OPENINGS_SHARE } from './signals';
import type { CheckItem, CheckStatus, Suggestion, WritingCriterion } from './types';

interface Candidate extends Suggestion {
  /** Higher = more urgent. Used to rank before the six are picked. */
  weight: number;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const quoteList = (items: readonly string[], max = 3) =>
  items
    .slice(0, max)
    .map((s) => `"${s}"`)
    .join(', ');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function priorityOf(weight: number): 1 | 2 | 3 {
  return weight >= 75 ? 1 : weight >= 50 ? 2 : 3;
}

export function buildAdvice(a: AnalysisCore): { checks: CheckItem[]; suggestions: Suggestion[]; strengths: string[] } {
  const checks: CheckItem[] = [];
  const candidates: Candidate[] = [];
  const check = (id: string, criterion: WritingCriterion, status: CheckStatus, label: string, detail: string) =>
    checks.push({ id, criterion, status, label, detail });
  const suggest = (id: string, criterion: WritingCriterion, weight: number, title: string, detail: string) =>
    candidates.push({ id, criterion, weight, priority: priorityOf(weight), title, detail });

  const { task, words, minWords } = a;
  const essay = task === 'task2';

  /* ---------------------------------------------------------------- length (Task Achievement / Response) */
  const { status: lengthStatus, missing } = a.length;
  if (lengthStatus === 'empty' || lengthStatus === 'tiny' || lengthStatus === 'short') {
    check('length', 'task', 'warn', 'Length', `${words} of ${minWords} words. ${missing} more to reach the minimum.`);
    suggest(
      'length',
      'task',
      lengthStatus === 'short' ? 95 : 100,
      `Write at least ${minWords} words`,
      lengthStatus === 'short'
        ? `You are ${plural(missing, 'word')} short. A short answer may not show enough language for the higher bands.`
        : `An answer of 20 words or fewer is rated band 1. Keep going: aim for about ${minWords + 20} words.`,
    );
  } else if (lengthStatus === 'long') {
    check('length', 'task', 'info', 'Length', `${words} words. There is no penalty for length, but a long answer costs ${essay ? 'checking time' : 'Task 2 time'}.`);
    suggest('length-long', 'task', 25, 'Keep an eye on length', `${words} words is plenty. Spend the spare minutes ${essay ? 'checking grammar and spelling' : 'on Task 2, which counts double'}.`);
  } else {
    check('length', 'task', 'pass', 'Length', lengthStatus === 'near' ? `${words} words: over the minimum. A few more gives you a safety margin.` : `${words} words: comfortably over the ${minWords}-word minimum.`);
  }

  // Under 40 words there is too little text for the other checks to mean anything.
  if (words < 40) return { checks, suggestions: candidates.slice(0, 1).map(strip), strengths: [] };

  /* ---------------------------------------------------------------- task-specific */
  if (task === 'task1' && a.overview) {
    if (a.overview.found) check('overview', 'task', 'pass', 'Overview', `Overview signal found in paragraph ${(a.overview.paragraph ?? 0) + 1}: "${a.overview.phrase ?? ''}".`);
    else {
      check('overview', 'task', 'warn', 'Overview', 'No overview signal found. Band 7 needs a clear overview of the main trends or differences.');
      suggest('overview', 'task', 90, 'Add a clear overview', 'Start your second paragraph with "Overall," and give the two or three biggest features, without figures.');
    }
    if (a.firstPerson.count > 0) {
      check('first-person', 'task', 'warn', 'No opinions', `Found ${quoteList(a.firstPerson.examples)}. A report describes the data, never your views.`);
      suggest('first-person', 'task', 80, 'Leave your opinion out', `Task 1 reports only the information shown. Remove ${quoteList(a.firstPerson.examples, 2)} and any reasons or predictions not in the visual.`);
    } else check('first-person', 'task', 'pass', 'No opinions', 'No "I" or "my": the report sticks to the information shown.');
    if (a.style.figures >= 3) check('figures', 'task', 'pass', 'Data support', `${plural(a.style.figures, 'figure')} quoted to support the main points.`);
    else {
      check('figures', 'task', 'info', 'Data support', 'Few figures found. If the visual has numbers, support each key feature with one.');
      suggest('figures', 'task', 55, 'Back up key features with figures', 'Quote a selected number for each main point ("rose from 19% to 88%"). Six to eight figures is usually enough.');
    }
    if (a.style.comparisons === 0) {
      check('comparisons', 'task', 'info', 'Comparisons', 'No comparison language found. The task asks you to make comparisons where relevant.');
      suggest('comparisons', 'task', 50, 'Compare, do not only describe', 'Link the data with "whereas", "higher than" or "the largest share", so the reader sees how the parts relate.');
    } else check('comparisons', 'task', 'pass', 'Comparisons', `${plural(a.style.comparisons, 'comparison')} made ("than", "whereas", "the highest" ...).`);
    if (a.overview.concludes) {
      check('t1-conclusion', 'task', 'info', 'No conclusion needed', 'Task 1 needs an overview, not a conclusion. Begin that paragraph with "Overall," instead.');
      suggest('t1-conclusion', 'task', a.overview.found ? 30 : 52, 'Turn the conclusion into an overview', 'A Task 1 report has no conclusion. Summarise the main trends under "Overall," and leave out opinions.');
    }
  }

  if (essay && a.position) {
    const { intro, conclusion, elsewhere, found } = a.position;
    if (intro.length) check('position', 'task', 'pass', 'Clear position', `Your view is stated in the introduction: "${intro[0] ?? ''}".`);
    else if (found) {
      check('position', 'task', 'info', 'Clear position', `Your view appears later (${quoteList([...conclusion, ...elsewhere], 1)}). Say it in the introduction too.`);
      suggest('position-early', 'task', 70, 'State your view in the introduction', 'Examiners look for a position that is clear from the start. End your introduction with one sentence that answers the question.');
    } else if (a.position.required) {
      check('position', 'task', 'warn', 'Clear position', 'No clear position phrase found (such as "My own view is that" or "I largely agree").');
      suggest('position', 'task', 90, 'Make your position obvious', 'Band 7 needs a clear, developed position. End your introduction with a thesis sentence, for example "I largely agree that ...", and keep it the same throughout.');
    } else {
      check('position', 'task', 'info', 'Clear position', 'No opinion phrase found. That is fine if the question does not ask for your view; make sure each part of it is answered.');
    }
    if (a.paragraphs >= 3) {
      if (a.conclusion?.found) check('conclusion', 'task', 'pass', 'Conclusion', `Your last paragraph sums up: "${a.conclusion.phrase ?? ''}".`);
      else {
        // Strong writers often conclude without a stock phrase, so this stays a gentle note.
        check('conclusion', 'task', 'info', 'Conclusion', 'No summing-up signal in the last paragraph. Check that it reads as a conclusion.');
        suggest('conclusion', 'task', 48, 'Make the ending a clear conclusion', 'Sum up your answer in the final paragraph ("In conclusion," or "On balance,") and restate your main reasons. No new ideas there.');
      }
      if (intro.length && !conclusion.length) {
        check('echo', 'task', 'info', 'Position in the conclusion', 'Your view is in the introduction but not repeated at the end.');
        suggest('echo', 'task', 45, 'Mirror your view in the conclusion', 'Restate the position from your introduction in different words, so the essay ends where it began.');
      } else if (intro.length && conclusion.length) check('echo', 'task', 'pass', 'Position in the conclusion', 'Your view is in both the introduction and the conclusion.');
    }
    if (a.genericOpening) {
      check('opening', 'task', 'info', 'Opening sentence', `Your essay opens with "${a.genericOpening}", a very general start.`);
      suggest('opening', 'task', 46, 'Open with the exact issue', `Openings such as "${a.genericOpening}, ..." could start any essay. Begin with the specific question you are answering.`);
    }
    if (a.style.examples > 0) check('examples', 'task', 'pass', 'Examples', `${plural(a.style.examples, 'example signal')} ("for example", "such as" ...).`);
    else {
      check('examples', 'task', 'info', 'Examples', 'No example signals found.');
      suggest('examples', 'task', 50, 'Support ideas with examples', 'Give each body paragraph a concrete example from your knowledge or experience: claim, reason, example, result.');
    }
    if (a.style.generalisations >= 3 && a.style.hedgeCount < 2) {
      check('generalise', 'task', 'info', 'Careful claims', `${plural(a.style.generalisations, 'sweeping word')} ("everyone", "always" ...) and few qualifiers.`);
      suggest('generalise', 'task', 35, 'Qualify big claims', 'Swap "everyone" or "always" for "many people", "tend to" or "in most cases". Over-generalising is named at band 7.');
    } else if (a.style.hedgeCount >= 2) check('generalise', 'task', 'pass', 'Careful claims', `Qualified claims such as ${quoteList(a.style.hedges.map((h) => h.phrase), 2)}.`);
  }

  if (task === 'letter' && a.letter) {
    const L = a.letter;
    if (L.greeting) check('greeting', 'task', 'pass', 'Greeting', `Opens with "${L.greeting}".`);
    else {
      check('greeting', 'task', 'warn', 'Greeting', 'No greeting found on the first line.');
      suggest('greeting', 'task', 85, 'Begin with the greeting given', 'Start with the line in the task, such as "Dear Sir or Madam," on a line of its own.');
    }
    if (L.signOff) check('signoff', 'task', 'pass', 'Sign-off', `Ends with "${L.signOff}".`);
    else {
      check('signoff', 'task', 'warn', 'Sign-off', 'No sign-off found at the end.');
      suggest('signoff', 'task', 80, 'Close the letter properly', 'Finish with a closing line, a sign-off such as "Yours faithfully," and your name.');
    }
    if (L.match === 'warn' || L.match === 'info') {
      check('match', 'task', L.match, 'Greeting and sign-off match', L.matchNote ?? '');
      if (L.match === 'warn') suggest('match', 'task', 82, 'Match your sign-off to the greeting', L.matchNote ?? '');
    } else if (L.match === 'ok') check('match', 'task', 'pass', 'Greeting and sign-off match', 'Your greeting and sign-off fit together.');
    if (L.opensWithName) {
      check('name-first', 'task', 'info', 'Opening line', 'The letter starts by giving your name.');
      suggest('name-first', 'task', 58, 'Start with your purpose, not your name', 'In a formal letter your name goes under the sign-off. Open with "I am writing to ..." instead.');
    }
    if (L.purposeEarly) check('purpose', 'task', 'pass', 'Purpose', 'Your reason for writing is clear at the start.');
    else if (L.register === 'informal') {
      // Friends' letters state their purpose in too many natural ways to be sure, so this stays a gentle polish note.
      check('purpose', 'task', 'info', 'Purpose', 'We could not spot your reason for writing in the first few sentences.');
      suggest('purpose', 'task', 36, 'Make your reason for writing clear early', 'After a friendly opening line, get to the point: the invitation, the news, the thanks or the favour you are asking for.');
    } else {
      check('purpose', 'task', 'info', 'Purpose', 'No "I am writing to ..." style opening found.');
      suggest('purpose', 'task', 60, 'Say why you are writing at once', 'A clear purpose in the first sentence is a band 7 feature: "I am writing to complain about ..."');
    }
  }

  /* ---------------------------------------------------------------- coherence and cohesion */
  check('paragraphs', 'coherence', a.paragraphHint.status, 'Paragraphing', a.paragraphHint.message);
  if (a.paragraphHint.status === 'warn') {
    suggest('paragraphs', 'coherence', a.paragraphs <= 1 ? 80 : 58, a.paragraphs <= 1 ? 'Use paragraphs' : 'Rethink your paragraph plan', a.paragraphHint.message);
  }

  const L = a.linkers;
  if (L.overused.length) {
    const top = L.overused[0];
    check('linker-overuse', 'coherence', 'warn', 'Linking words', `${L.overused.map((o) => `"${o.phrase}" ×${o.count}`).join(', ')}. Overuse makes linking mechanical.`);
    if (top) suggest('linker-overuse', 'coherence', 65, `Use "${top.phrase}" less often`, `It appears ${top.count} times. Vary it, or connect ideas with reference words such as "this", "these" or "such".`);
  } else if (L.total === 0 && a.sentences >= 4) {
    check('linker-overuse', 'coherence', 'info', 'Linking words', 'No linking words found. A few well-placed ones help the reader follow.');
    suggest('linkers-none', 'coherence', 45, 'Signpost your ideas', 'Add a few linkers where the logic changes: "however" for contrast, "as a result" for consequences.');
  } else check('linker-overuse', 'coherence', 'pass', 'Linking words', `${plural(L.distinct, 'different linker')} across ${plural(L.byFunction.length, 'function')}, none overused.`);

  if (L.stacking) {
    check('stacking', 'coherence', 'warn', 'Sentence openings', `${pct(L.initialShare)} of sentences open with a linking word${L.initialRun >= 4 ? `, ${L.initialRun} in a row` : ''}.`);
    suggest('stacking', 'coherence', 70, 'Stop starting every sentence with a linker', 'Begin some sentences with the subject, and link with "this", "which" or "although" inside the sentence. Natural cohesion goes unnoticed.');
  } else if (a.sentences >= 8 && L.initialShare >= BUSY_OPENINGS_SHARE) {
    // Between the band 8 samples (under a fifth) and clear stacking: worth knowing, not an error.
    check('stacking', 'coherence', 'info', 'Sentence openings', `${pct(L.initialShare)} of sentences open with a linking word. Strong answers open about one in five this way.`);
    suggest('busy-openings', 'coherence', 43, 'Start fewer sentences with a linker', `${pct(L.initialShare)} of your sentences begin with words such as "Firstly" or "Moreover". Let some ideas connect through "this", "which" or a shared subject instead.`);
  } else if (a.sentences >= 5) check('stacking', 'coherence', 'pass', 'Sentence openings', 'Linking words are not stacked at the start of sentences.');

  if (a.shortParagraphs.length) {
    const list = a.shortParagraphs.map((p) => `paragraph ${p.index + 1} (${p.words} words)`).join(', ');
    check('short-paragraphs', 'coherence', essay ? 'warn' : 'info', 'Paragraph development', `Very short: ${list}.`);
    suggest('short-paragraphs', essay ? 'task' : 'coherence', essay ? 55 : 35, 'Develop your short paragraphs', essay ? 'A body paragraph needs a topic sentence, an explanation and an example. Aim for 80 to 110 words.' : `Check ${list}: merge it with a neighbour or add a detail.`);
  } else if (a.paragraphs > 1) check('short-paragraphs', 'coherence', 'pass', 'Paragraph development', 'No very short paragraphs.');

  /* ---------------------------------------------------------------- lexical resource */
  const lex = a.lexical;
  if (words < 80) check('variety', 'lexical', 'info', 'Word variety', 'Write a little more to measure word variety.');
  else if (lex.level === 'low') {
    check('variety', 'lexical', 'warn', 'Word variety', `Variety score ${pct(lex.mattr)}: many words repeat.`);
    suggest('variety', 'lexical', 48, 'Widen your word choice', 'Try synonyms, pronouns and paraphrase for the words you repeat most (see the chips below).');
  } else check('variety', 'lexical', lex.level === 'good' ? 'pass' : 'info', 'Word variety', `Variety score ${pct(lex.mattr)}: ${lex.level === 'good' ? 'a healthy range of different words' : 'some repetition, but fair'}.`);

  const heavy = lex.repeated[0];
  if (heavy && heavy.count >= Math.max(6, Math.round(words * 0.03))) {
    check('repeated', 'lexical', 'info', 'Repeated words', `"${heavy.phrase}" appears ${heavy.count} times.`);
    suggest('repeated', 'lexical', 40, `Vary "${heavy.phrase}"`, `It appears ${heavy.count} times. Key topic words can repeat, but swap in a synonym or "they", "this" now and then.`);
  }

  const plain = a.plainWords.reduce((n, w) => n + w.count, 0);
  if (a.plainWords.length && (plain >= 6 || (a.plainWords[0]?.count ?? 0) >= 4)) {
    const list = a.plainWords.slice(0, 3).map((w) => `"${w.phrase}" ×${w.count}`).join(', ');
    check('plain-words', 'lexical', 'info', 'Everyday words', `${list}.`);
    suggest('plain-words', 'lexical', 47, 'Swap everyday words for precise ones', `${list}. Try "vital" for "very important", "considerable" for "big", "beneficial" for "good".`);
  }

  if (a.cliches.length) {
    check('cliches', 'lexical', 'warn', 'Memorised phrases', `${quoteList(a.cliches.map((c) => c.phrase))}. Examiners spot stock phrases at once.`);
    suggest('cliches', 'lexical', 72, 'Drop the stock phrases', `Replace ${quoteList(a.cliches.map((c) => c.phrase), 2)} with a plain sentence about this exact question. Memorised language is a band 4 feature.`);
  } else check('cliches', 'lexical', 'pass', 'Memorised phrases', 'No stock phrases from our list.');

  if (a.misspellings.length) {
    const list = a.misspellings.slice(0, 4).map((m) => `${m.wrong} → ${m.right}`).join(', ');
    check('spelling', 'lexical', 'warn', 'Spelling', `Check: ${list}.`);
    suggest('spelling', 'lexical', 64, 'Fix common misspellings', `${list}. The real test has no spellcheck, so add these to your error log.`);
  } else check('spelling', 'lexical', 'pass', 'Spelling', 'No common misspellings from our list. Proofread for the rest.');

  const hurting = a.informal.filter((f) => f.hurts);
  if (hurting.length) {
    const what = hurting.map((f) => (f.kind === 'exclamation' || f.kind === 'question' ? f.label.toLowerCase() : `${f.label.toLowerCase()} (${quoteList(f.examples, 2)})`)).join('; ');
    check('register', 'lexical', 'warn', 'Style', `Too informal for this task: ${what}.`);
    const first = hurting[0];
    suggest('register', 'lexical', 74, essay ? 'Keep the style academic' : task === 'task1' ? 'Keep the report formal' : 'Match the tone to your reader', first?.instead ? `${first.label}: use ${first.instead} instead.${hurting.length > 1 ? ` Also check ${hurting.slice(1).map((f) => f.label.toLowerCase()).join(', ')}.` : ''}` : what);
  } else if (task === 'letter' && a.letter?.register === 'informal') check('register', 'lexical', 'pass', 'Style', 'A friendly, informal style suits a letter to a friend.');
  else check('register', 'lexical', 'pass', 'Style', 'No chatty words or contractions: the style fits the task.');

  if (a.copied && a.copied.words >= 16) {
    check('copied', 'lexical', 'warn', 'Own words', `About ${a.copied.words} words match the question, such as "${a.copied.longest}".`);
    suggest('copied', 'lexical', 84, 'Paraphrase the question', 'Words copied from the question are not counted. Rewrite it with synonyms and a different sentence structure.');
  } else if (a.copied && a.copied.words >= 10) {
    // Names of things often cannot be paraphrased, so a few matching phrases are only a note.
    check('copied', 'lexical', 'info', 'Own words', `A few phrases match the question (${a.copied.words} words), such as "${a.copied.longest}". Keep names of things, paraphrase the rest.`);
  } else if (a.copied) check('copied', 'lexical', 'pass', 'Own words', 'Written in your own words, not copied from the question.');

  /* ---------------------------------------------------------------- grammatical range and accuracy */
  if (a.longSentences.length) {
    // Long sentences are not errors in themselves (strong writers use controlled ones); past 50 words they are
    // usually run-ons that hide mistakes, so only those are a warning.
    const longest = [...a.longSentences].sort((x, y) => y.words - x.words)[0];
    const serious = (longest?.words ?? 0) > 50;
    check('long-sentences', 'grammar', serious ? 'warn' : 'info', 'Sentence length', `${plural(a.longSentences.length, 'sentence')} over 35 words (average ${a.avgSentenceLength}).`);
    suggest('long-sentences', 'grammar', serious ? 56 : 30, 'Split very long sentences', `"${longest?.preview ?? ''}" runs to ${longest?.words ?? 0} words. Long sentences hide errors; break them at a natural point.`);
  } else if (a.sentences >= 4 && a.avgSentenceLength < 11) {
    check('long-sentences', 'grammar', 'info', 'Sentence length', `Average ${a.avgSentenceLength} words: mostly short sentences.`);
    suggest('short-sentences', 'grammar', 42, 'Combine some short sentences', 'Join related ideas with "although", "which" or "because" to show a range of structures.');
  } else check('long-sentences', 'grammar', 'pass', 'Sentence length', `Average ${a.avgSentenceLength} words per sentence: a comfortable mix.`);

  // Task 1 reports lean on participle clauses and data phrases, so the bar for "mostly simple" is lower there.
  if (a.sentences >= 4) {
    if (a.style.complexShare < (task === 'task1' ? 0.15 : 0.3)) {
      check('complex', 'grammar', 'info', 'Sentence variety', `About ${pct(a.style.complexShare)} of sentences have a clause with "which", "because", "although" and similar words.`);
      suggest('complex', 'grammar', 44, 'Add some complex sentences', 'Band 6 and above needs a mix of simple and complex forms: try a relative clause ("which ...") or a concession ("Although ...").');
    } else check('complex', 'grammar', 'pass', 'Sentence variety', `About ${pct(a.style.complexShare)} of sentences use a complex structure: a good mix.`);
  }

  if (a.wordForms.length) {
    const list = a.wordForms.map((w) => `${w.wrong} → ${w.right}`).join(', ');
    check('word-forms', 'grammar', 'warn', 'Uncountable nouns', `${list}.`);
    suggest('word-forms', 'grammar', 60, 'Fix uncountable plurals', `${list}. These nouns have no plural: say "a piece of", "some" or "much" instead.`);
  } else check('word-forms', 'grammar', 'pass', 'Uncountable nouns', 'No plural slips such as "informations" or "advices".');

  const opener = a.repeatedOpeners[0];
  if (opener) {
    check('openers', 'grammar', 'info', 'Sentence starts', `${opener.count} sentences start with "${opener.phrase}".`);
    suggest('openers', 'grammar', 38, 'Vary how sentences begin', `${opener.count} sentences start with "${opener.phrase}". Open some with a clause, a time phrase or a different subject.`);
  } else if (a.sentences >= 5) check('openers', 'grammar', 'pass', 'Sentence starts', 'Sentence openings are varied.');

  return { checks, suggestions: pickSuggestions(candidates), strengths: strengthsOf(a, checks) };
}

function strip({ weight: _weight, ...rest }: Candidate): Suggestion {
  return rest;
}

/** The six most useful, at most two per criterion first so the list is not all one thing, then the rest by rank. */
function pickSuggestions(all: Candidate[]): Suggestion[] {
  const ranked = [...all].sort((x, y) => y.weight - x.weight);
  const picked: Candidate[] = [];
  const perCriterion = new Map<WritingCriterion, number>();
  for (const c of ranked) {
    if (picked.length >= 6) break;
    const n = perCriterion.get(c.criterion) ?? 0;
    if (n >= 2) continue;
    picked.push(c);
    perCriterion.set(c.criterion, n + 1);
  }
  for (const c of ranked) {
    if (picked.length >= 6) break;
    if (!picked.includes(c)) picked.push(c);
  }
  return picked.sort((x, y) => y.weight - x.weight).map(strip);
}

function strengthsOf(a: AnalysisCore, checks: readonly CheckItem[]): string[] {
  const passed = (id: string) => checks.some((c) => c.id === id && c.status === 'pass');
  const out: string[] = [];
  if (a.task === 'task1' && a.overview?.found) out.push('A clear overview signal');
  if (a.task === 'task1' && a.style.figures >= 6) out.push('Key features backed with figures');
  if (a.task === 'task2' && passed('echo')) out.push('Your position is clear from start to finish');
  if (a.task === 'letter' && a.letter?.purposeEarly && a.letter.match === 'ok') out.push('Purpose clear and a well-matched sign-off');
  if (passed('paragraphs')) out.push('Clear paragraphing');
  // Praise linking only when openings are clearly varied, so it never contradicts CompareWithModel's numbers.
  if (passed('linker-overuse') && passed('stacking') && a.linkers.initialShare < 0.3) out.push('Varied, natural linking');
  if (a.lexical.level === 'good' && a.words >= 80) out.push('A healthy range of vocabulary');
  if (passed('register') && a.task !== 'letter') out.push('A suitably formal style');
  if (passed('complex') && passed('long-sentences')) out.push('A good mix of sentence types');
  if (a.task === 'task2' && a.style.examples >= 2) out.push('Ideas supported with examples');
  return out.slice(0, 4);
}
