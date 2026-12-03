/**
 * Semantic validation of content files: everything ./schema.ts cannot express.
 * Used by scripts/validate-content.ts (CLI), scripts/build-content-index.ts and the content unit test.
 */
import { z } from 'zod';
import {
  ContentFile,
  type ChartSpec,
  type ContentKind,
  type Exercise,
  type ListeningSet,
  type QuestionGroup,
  type ReadingSet,
} from './schema';
import { fitsWordLimit, normalizeAnswer, normalizeForSearch, paragraphs, parseWordLimit, wordCount } from './text';

export interface ValidationResult {
  ok: boolean;
  kind?: ContentKind;
  errors: string[];
  warnings: string[];
  /** Handy numbers (word counts, item counts) printed by the CLI. */
  stats: Record<string, number | string>;
  data?: ContentFile;
}

const TFNG = ['TRUE', 'FALSE', 'NOT GIVEN'];
const YNNG = ['YES', 'NO', 'NOT GIVEN'];
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const BODY_TYPES = new Set(['summary-completion', 'note-completion', 'table-completion', 'flow-chart-completion', 'form-completion', 'diagram-labelling']);
const MATCH_TYPES = new Set(['matching-headings', 'matching-information', 'matching-features', 'matching-sentence-endings', 'matching']);
const GAP = /_{4,}/g;

class Report {
  errors: string[] = [];
  warnings: string[] = [];
  stats: Record<string, number | string> = {};
  err(msg: string) { this.errors.push(msg); }
  warn(msg: string) { this.warnings.push(msg); }
}

function uniqueIds(items: readonly { id: string }[], what: string, r: Report) {
  const seen = new Set<string>();
  for (const it of items) {
    if (seen.has(it.id)) r.err(`${what}: duplicate id "${it.id}"`);
    seen.add(it.id);
  }
}

function countMatches(s: string, re: RegExp): number {
  return (s.match(re) ?? []).length;
}

function bodyText(g: QuestionGroup): string {
  const b = g.body;
  if (!b) return '';
  if (b.kind === 'text') return b.text;
  if (b.kind === 'flow') return b.steps.join('\n');
  return [b.headers.join(' | '), ...b.rows.map((row) => row.join(' | '))].join('\n');
}

/** Validate the question groups of a reading or listening set against its source text. */
function checkGroups(
  groups: readonly QuestionGroup[],
  source: string,
  opts: { paragraphLabels: string[]; expectedTotal: number; where: 'reading' | 'listening' },
  r: Report,
) {
  const src = normalizeForSearch(source);
  const groupIds = new Set<string>();
  let expectedN = 1;
  const evidencePositions: { n: number; pos: number }[] = [];
  const types = new Set<string>();

  for (const g of groups) {
    const at = `group "${g.id}" (${g.type})`;
    if (groupIds.has(g.id)) r.err(`${at}: duplicate group id`);
    groupIds.add(g.id);
    types.add(g.type);

    if (/\bquestions?\s+\d/i.test(g.instructions)) r.err(`${at}: instructions must not mention question numbers (the app adds "Questions x-y")`);

    for (const it of g.items) {
      if (it.n !== expectedN) r.err(`${at}: question numbers must run 1,2,3... without gaps; expected ${expectedN} but found ${it.n}`);
      expectedN = it.n + 1;
    }

    const optionKeys = (g.options ?? []).map((o) => o.key);
    if (new Set(optionKeys).size !== optionKeys.length) r.err(`${at}: duplicate option keys`);
    const typed = g.type === 'sentence-completion' || g.type === 'short-answer' || (BODY_TYPES.has(g.type) && !g.options);
    const limit = parseWordLimit(g.wordLimit);
    if (typed && !limit) r.err(`${at}: typed-answer groups need a wordLimit such as "NO MORE THAN TWO WORDS AND/OR A NUMBER"`);
    if (!typed && g.wordLimit) r.warn(`${at}: wordLimit is ignored for choice-type groups`);

    /* ---- type-specific structure ---- */
    if (g.type === 'multiple-choice') {
      for (const it of g.items) {
        const want = opts.where === 'listening' ? 3 : 4;
        if (it.choices && it.choices.length !== want) {
          if (opts.where === 'listening') r.err(`${at} Q${it.n}: Listening multiple choice has exactly 3 options (A-C)`);
          else r.warn(`${at} Q${it.n}: Reading multiple choice normally has 4 options (A-D)`);
        }
      }
      if (g.options) r.err(`${at}: use per-item "choices" for multiple-choice, not group "options"`);
      for (const it of g.items) {
        if (!it.prompt) r.err(`${at} Q${it.n}: prompt required`);
        if (!it.choices) r.err(`${at} Q${it.n}: choices required`);
        const idx = LETTERS.indexOf(it.answer[0] ?? '');
        if (it.answer.length !== 1 || idx < 0 || (it.choices && idx >= it.choices.length)) r.err(`${at} Q${it.n}: answer must be one letter A-${LETTERS[(it.choices?.length ?? 4) - 1]}`);
        if (it.choices && new Set(it.choices.map((c) => c.toLowerCase())).size !== it.choices.length) r.err(`${at} Q${it.n}: duplicate choices`);
      }
      const letters = g.items.map((it) => it.answer[0]);
      if (g.items.length >= 4 && new Set(letters).size === 1) r.warn(`${at}: every answer is "${letters[0]}"; vary the position of correct options`);
    } else if (g.type === 'multiple-select') {
      if (!g.options || g.options.length < 4) r.err(`${at}: needs group "options" (at least 4, usually 5: A-E)`);
      if (!g.prompt) r.err(`${at}: needs a group "prompt" (the question stem)`);
      if (g.items.length < 2) r.err(`${at}: needs one item per correct letter (at least 2)`);
      const picked = g.items.map((it) => it.answer[0] ?? '');
      if (new Set(picked).size !== picked.length) r.err(`${at}: each item must carry a different correct letter`);
      for (const it of g.items) {
        if (it.answer.length !== 1 || !optionKeys.includes(it.answer[0] ?? '')) r.err(`${at} Q${it.n}: answer must be one of the option keys`);
        if (it.choices) r.err(`${at} Q${it.n}: "choices" not allowed here (use group options)`);
      }
    } else if (g.type === 'true-false-not-given' || g.type === 'yes-no-not-given') {
      const allowed = g.type === 'true-false-not-given' ? TFNG : YNNG;
      if (g.options) r.err(`${at}: options are implicit for this type; remove "options"`);
      for (const it of g.items) {
        if (!it.prompt) r.err(`${at} Q${it.n}: prompt (the statement) required`);
        if (it.answer.length !== 1 || !allowed.includes(it.answer[0] ?? '')) r.err(`${at} Q${it.n}: answer must be exactly one of ${allowed.join(' / ')}`);
      }
      if (g.items.length >= 4) {
        const used = new Set(g.items.map((it) => it.answer[0]));
        if (used.size < 3) r.warn(`${at}: with ${g.items.length} items, use all three answers (${allowed.join(', ')}) at least once`);
      }
    } else if (MATCH_TYPES.has(g.type)) {
      if (!g.options) r.err(`${at}: needs shared "options"`);
      for (const it of g.items) {
        if (!it.prompt) r.err(`${at} Q${it.n}: prompt required`);
        if (it.answer.length !== 1 || !optionKeys.includes(it.answer[0] ?? '')) r.err(`${at} Q${it.n}: answer must be one of the option keys (${optionKeys.join(', ')})`);
      }
      const answers = g.items.map((it) => it.answer[0]);
      if (!g.allowReuse && new Set(answers).size !== answers.length) r.err(`${at}: an option is used twice; set "allowReuse": true (and say so in the instructions) or change the answers`);
      if (!g.allowReuse && g.type !== 'matching-headings' && g.type !== 'matching-information' && g.options && g.options.length <= g.items.length) {
        r.warn(`${at}: give more options than questions (at least one distractor)`);
      }
      if (g.type === 'matching-headings') {
        if (g.options && g.options.length <= g.items.length) r.warn(`${at}: give more headings than paragraphs (2-3 distractors)`);
        for (const it of g.items) {
          const m = /^Paragraph ([A-L])$/.exec(it.prompt ?? '');
          if (!m) r.err(`${at} Q${it.n}: prompt must be exactly "Paragraph X"`);
          else if (!opts.paragraphLabels.includes(m[1] ?? '')) r.err(`${at} Q${it.n}: paragraph ${m[1]} does not exist in the text`);
        }
      }
      if (g.type === 'matching-information') {
        for (const k of optionKeys) if (!opts.paragraphLabels.includes(k)) r.err(`${at}: option key "${k}" is not a paragraph label of the text`);
      }
    } else if (BODY_TYPES.has(g.type)) {
      if (!g.body) r.err(`${at}: needs a "body" containing the gaps [[n]]`);
      const body = bodyText(g);
      const inBody = [...body.matchAll(/\[\[(\d+)\]\]/g)].map((m) => Number(m[1]));
      for (const it of g.items) {
        const c = inBody.filter((n) => n === it.n).length;
        if (c !== 1) r.err(`${at} Q${it.n}: body must contain the gap [[${it.n}]] exactly once (found ${c})`);
        if (it.choices) r.err(`${at} Q${it.n}: "choices" not allowed here`);
      }
      for (const n of inBody) if (!g.items.some((it) => it.n === n)) r.err(`${at}: body has gap [[${n}]] but no item with that number`);
      if (g.options) {
        for (const it of g.items) if (it.answer.length !== 1 || !optionKeys.includes(it.answer[0] ?? '')) r.err(`${at} Q${it.n}: with a word bank, the answer must be one option key`);
        if (g.options.length <= g.items.length) r.warn(`${at}: a word bank should contain more options than gaps`);
      }
    } else if (g.type === 'sentence-completion') {
      for (const it of g.items) {
        if (!it.prompt || countMatches(it.prompt, GAP) !== 1) r.err(`${at} Q${it.n}: prompt must contain exactly one gap written as ____ (four underscores)`);
      }
    } else if (g.type === 'short-answer') {
      for (const it of g.items) if (!it.prompt) r.err(`${at} Q${it.n}: prompt required`);
    } else if (g.type === 'map-labelling') {
      if (!g.map) r.err(`${at}: needs a "map"`);
      const letters = (g.map?.features ?? []).flatMap((f) => ('letter' in f && f.letter ? [f.letter] : []));
      if (new Set(letters).size !== letters.length) r.err(`${at}: a map letter is used twice`);
      if (letters.length <= g.items.length) r.warn(`${at}: put more letters on the map than there are questions`);
      for (const it of g.items) {
        if (!it.prompt) r.err(`${at} Q${it.n}: prompt (the place to find) required`);
        if (it.answer.length !== 1 || !letters.includes(it.answer[0] ?? '')) r.err(`${at} Q${it.n}: answer must be a letter that exists on the map (${letters.join(', ')})`);
      }
      const answers = g.items.map((it) => it.answer[0]);
      if (new Set(answers).size !== answers.length) r.err(`${at}: two questions share the same map letter`);
      for (const f of g.map?.features ?? []) {
        if ('x' in f && (f.x < 0 || f.x > 100 || f.y < 0 || f.y > (g.map?.height ?? 100))) r.err(`${at}: a map feature lies outside the canvas`);
      }
    }
    if (g.map && g.type !== 'map-labelling') r.err(`${at}: "map" is only for map-labelling groups`);
    if (g.body && !BODY_TYPES.has(g.type)) r.err(`${at}: "body" is only for completion groups`);

    /* ---- typed answers: word limit + presence in the text ---- */
    if (typed) {
      for (const it of g.items) {
        for (const a of it.answer) {
          if (limit && !fitsWordLimit(a, limit)) r.err(`${at} Q${it.n}: answer "${a}" breaks the word limit (${g.wordLimit})`);
        }
        // Names spelt aloud ("D-E-V-E-R-I-L-L") count as the name; long digit strings (phone numbers) are spoken
        // digit by digit in listening scripts, so they cannot be matched literally.
        const spelt = source.replace(/\b(?:[A-Za-z0-9]-)+[A-Za-z0-9]\b/g, (m) => m.replace(/-/g, ''));
        const longNumber = opts.where === 'listening' && it.answer.some((a) => /^\d{5,}$/.test(a.replace(/[\s-]/g, '')));
        const found = longNumber || it.answer.some((a) => src.includes(normalizeForSearch(a)) || normalizeForSearch(normalizeAnswer(source)).includes(normalizeAnswer(a)) || normalizeAnswer(spelt).includes(normalizeAnswer(a)));
        if (!found) r.err(`${at} Q${it.n}: none of the accepted answers (${it.answer.join(' / ')}) appears in the ${opts.where === 'reading' ? 'passage' : 'script'}; typed answers must be words taken from the text`);
      }
    }

    /* ---- evidence ---- */
    for (const it of g.items) {
      const notGiven = it.answer[0] === 'NOT GIVEN';
      if (!it.evidence) {
        if (!notGiven) r.err(`${at} Q${it.n}: evidence (a verbatim quote from the text) is required`);
        continue;
      }
      const pos = src.indexOf(normalizeForSearch(it.evidence));
      if (pos < 0) r.err(`${at} Q${it.n}: evidence is not a verbatim quote from the text: "${it.evidence.slice(0, 70)}..."`);
      else evidencePositions.push({ n: it.n, pos });
    }
  }

  const total = expectedN - 1;
  r.stats.questions = total;
  r.stats.types = [...types].join(', ');
  if (total !== opts.expectedTotal) r.err(`set must have exactly ${opts.expectedTotal} questions, found ${total}`);

  if (opts.where === 'reading') {
    // These types follow the order of the text in the real test.
    const ordered = new Set(['multiple-choice', 'true-false-not-given', 'yes-no-not-given', 'sentence-completion', 'short-answer']);
    for (const g of groups) {
      if (!ordered.has(g.type)) continue;
      let last = -1;
      for (const it of g.items) {
        const e = evidencePositions.find((x) => x.n === it.n);
        if (!e) continue;
        if (e.pos + 200 < last) r.warn(`group "${g.id}" Q${it.n}: ${g.type} questions should follow the order of the text (its evidence comes before the previous question's)`);
        last = Math.max(last, e.pos);
      }
    }
  }
  if (opts.where === 'listening') {
    let last = -1;
    for (const e of evidencePositions) {
      if (e.pos + 400 < last) r.warn(`Q${e.n}: its evidence comes well before the previous question's evidence; listening questions should follow the order of the recording`);
      last = Math.max(last, e.pos);
    }
  }
}

function checkReading(d: ReadingSet, r: Report) {
  const idRe = d.module === 'academic' ? /^ac-t(\d\d)-p([123])$/ : /^gt-t(\d\d)-s([123])$/;
  const m = idRe.exec(d.id);
  if (!m) r.err(`id "${d.id}" must look like ${d.module === 'academic' ? 'ac-t01-p1' : 'gt-t01-s1'}`);
  else if (Number(m[1]) !== d.test || Number(m[2]) !== d.part) r.err(`id "${d.id}" does not match test ${d.test} / part ${d.part}`);

  const allParas = d.texts.flatMap((t) => t.paragraphs);
  const source = d.texts.map((t) => [t.title ?? '', ...t.paragraphs.map((p) => p.text)].join('\n')).join('\n');
  const words = wordCount(d.texts.map((t) => t.paragraphs.map((p) => p.text).join(' ')).join(' '));
  r.stats.words = words;

  const labels = allParas.flatMap((p) => (p.label ? [p.label] : []));
  if (labels.length && labels.length !== allParas.length) r.err('either label every paragraph (A, B, C ...) or none');
  if (labels.length) {
    labels.forEach((l, i) => {
      if (l !== String.fromCharCode(65 + i)) r.err(`paragraph labels must run A, B, C ... in order (found "${l}" at position ${i + 1})`);
    });
  }
  const needsLabels = d.groups.some((g) => g.type === 'matching-headings' || g.type === 'matching-information');
  if (needsLabels && !labels.length) r.err('paragraph labels are required when a group refers to paragraphs');

  let expectedTotal: number;
  if (d.module === 'academic') {
    expectedTotal = d.part === 3 ? 14 : 13;
    if (d.texts.length !== 1) r.err('an Academic passage is exactly one text');
    if (allParas.length < 5) r.err('an Academic passage needs at least 5 paragraphs');
    if (words < 720 || words > 1000) r.err(`Academic passage length must be 720-1000 words, found ${words}`);
    else if (words < 750 || words > 950) r.warn(`Academic passage: aim for 750-950 words, found ${words}`);
  } else {
    expectedTotal = d.part === 1 ? 14 : 13;
    if (d.part !== 3 && d.texts.length < 2) r.err('General Training sections 1 and 2 contain two or three short texts');
    if (d.part === 3 && d.texts.length !== 1) r.err('General Training section 3 is one long text');
    const [lo, hi] = d.part === 3 ? [720, 1000] : [450, 900];
    const [idealLo, idealHi] = d.part === 1 ? [500, 850] : d.part === 2 ? [550, 850] : [750, 950];
    if (words < lo || words > hi) r.err(`General Training section ${d.part} length must be ${lo}-${hi} words in total, found ${words}`);
    else if (words < idealLo || words > idealHi) r.warn(`General Training section ${d.part}: aim for ${idealLo}-${idealHi} words, found ${words}`);
  }
  checkGroups(d.groups, source, { paragraphLabels: labels, expectedTotal, where: 'reading' }, r);
  if (new Set(d.groups.map((g) => g.type)).size < 2) r.err('use at least two different question types in a reading set');
  for (const t of d.glossary ?? []) {
    if (!normalizeForSearch(source).includes(normalizeForSearch(t.term))) r.warn(`glossary term "${t.term}" does not appear in the text`);
  }
}

function checkListening(d: ListeningSet, r: Report) {
  const m = /^ls-t(\d\d)-p([1-4])$/.exec(d.id);
  if (!m) r.err(`id "${d.id}" must look like ls-t01-p1`);
  else if (Number(m[1]) !== d.test || Number(m[2]) !== d.part) r.err(`id "${d.id}" does not match test ${d.test} / part ${d.part}`);

  const ids = d.speakers.map((s) => s.id);
  if (new Set(ids).size !== ids.length) r.err('duplicate speaker ids');
  for (const turn of d.script) if (!ids.includes(turn.speaker)) r.err(`script uses unknown speaker "${turn.speaker}"`);
  for (const s of d.speakers) if (!d.script.some((t) => t.speaker === s.id)) r.warn(`speaker ${s.id} (${s.name}) never speaks`);
  const source = d.script.map((t) => t.text).join('\n');
  const words = wordCount(source);
  r.stats.words = words;
  r.stats.estMinutes = (words / 150).toFixed(1);
  if (words < 600 || words > 1150) r.err(`script length must be 600-1150 words, found ${words}`);
  else if (words < 700 || words > 1050) r.warn(`script: aim for 700-1000 words, found ${words}`);
  if ((d.part === 1 || d.part === 3) && d.speakers.length < 2) r.err(`part ${d.part} is a conversation: at least two speakers`);
  if (d.part === 4 && d.speakers.length !== 1) r.err('part 4 is a monologue: exactly one speaker');
  if (d.part === 2 && d.speakers.length > 2) r.warn('part 2 is normally a monologue (one main speaker)');
  d.script.forEach((t, i) => {
    if (wordCount(t.text) > 95) r.warn(`turn ${i + 1} is over 95 words; split long turns so text-to-speech stays natural`);
  });
  checkGroups(d.groups, source, { paragraphLabels: [], expectedTotal: 10, where: 'listening' }, r);
  // The player shows speaker names, so a typed answer must never be readable there.
  const names = d.speakers.map((sp) => normalizeAnswer(sp.name));
  for (const g of d.groups) {
    if (g.options || g.type === 'multiple-choice' || g.type === 'map-labelling') continue;
    for (const it of g.items) {
      for (const a of it.answer) {
        const n = normalizeAnswer(a);
        if (n.length >= 3 && names.some((name) => name.split(' ').includes(n) || name === n)) r.err(`Q${it.n}: the answer "${a}" is visible in a speaker's name; rename the speaker (for example first name only)`);
      }
    }
  }
}

function checkExercises(exercises: readonly Exercise[], r: Report) {
  uniqueIds(exercises, 'exercise', r);
  for (const e of exercises) {
    const at = `exercise "${e.id}" (${e.kind})`;
    if (e.kind === 'mcq') {
      if (e.answer >= e.options.length) r.err(`${at}: answer index out of range`);
      if (new Set(e.options.map((o) => o.toLowerCase())).size !== e.options.length) r.err(`${at}: duplicate options`);
    } else if (e.kind === 'gap') {
      if (countMatches(e.prompt, GAP) !== 1) r.err(`${at}: prompt must contain exactly one gap written as ____`);
    } else if (e.kind === 'spot') {
      if (e.errorIndex >= e.segments.length) r.err(`${at}: errorIndex out of range`);
      if (e.errorIndex >= 0 && !e.correction) r.err(`${at}: give the "correction" for the wrong segment`);
    } else if (e.kind === 'match') {
      if (new Set(e.pairs.map((p) => p[0])).size !== e.pairs.length || new Set(e.pairs.map((p) => p[1])).size !== e.pairs.length) r.err(`${at}: pair sides must be unique`);
    }
  }
  const kinds = new Set(exercises.map((e) => e.kind));
  if (exercises.length >= 10 && kinds.size < 3) r.warn('use at least three exercise kinds (mcq, gap, order, spot, match) for variety');
  const mcq = exercises.filter((e) => e.kind === 'mcq');
  if (mcq.length >= 4 && new Set(mcq.map((e) => e.answer)).size === 1) r.warn('all mcq answers sit at the same index; vary them');
}

function checkChart(c: ChartSpec, at: string, r: Report) {
  if (c.kind === 'line' || c.kind === 'bar') {
    for (const s of c.series) if (s.values.length !== c.categories.length) r.err(`${at}: series "${s.name}" has ${s.values.length} values for ${c.categories.length} categories`);
    if (new Set(c.series.map((s) => s.name)).size !== c.series.length) r.err(`${at}: duplicate series names`);
  } else if (c.kind === 'pie') {
    const pct = !c.unit || c.unit === '%';
    for (const p of c.pies) {
      const sum = p.slices.reduce((a, s) => a + s.value, 0);
      if (pct && Math.abs(sum - 100) > 0.6) r.err(`${at}: pie "${p.title}" slices sum to ${sum}, expected 100`);
    }
  } else if (c.kind === 'table') {
    for (const row of c.rows) if (row.length !== c.columns.length) r.err(`${at}: a table row has ${row.length} cells for ${c.columns.length} columns`);
  } else if (c.kind === 'maps') {
    for (const mp of c.maps) for (const f of mp.spec.features) {
      if ('x' in f && (f.x < 0 || f.x > 100 || f.y < 0 || f.y > mp.spec.height)) r.err(`${at}: a map feature lies outside the canvas`);
    }
  }
}

function checkHighlights(highlights: readonly { phrase: string }[], textBody: string, at: string, r: Report) {
  const t = normalizeForSearch(textBody);
  for (const h of highlights) if (!t.includes(normalizeForSearch(h.phrase))) r.err(`${at}: highlight "${h.phrase}" is not a verbatim phrase from the model text`);
}

function checkWords(textBody: string, lo: number, hi: number, at: string, r: Report, ideal?: [number, number]) {
  const w = wordCount(textBody);
  if (w < lo || w > hi) r.err(`${at}: must be ${lo}-${hi} words, found ${w}`);
  else if (ideal && (w < ideal[0] || w > ideal[1])) r.warn(`${at}: aim for ${ideal[0]}-${ideal[1]} words, found ${w}`);
}

/** Count em dashes in every string of a content object (the house style avoids them). */
function countEmDashes(value: unknown): number {
  if (typeof value === 'string') return (value.match(/\u2014/g) ?? []).length;
  if (Array.isArray(value)) return value.reduce((a: number, v) => a + countEmDashes(v), 0);
  if (value && typeof value === 'object') return Object.values(value).reduce((a: number, v) => a + countEmDashes(v), 0);
  return 0;
}

/** Validate one parsed JSON content file. `fileBase` (file name without .json) is checked against the id when given. */
export function validateContent(raw: unknown, fileBase?: string): ValidationResult {
  const r = new Report();
  const parsed = ContentFile.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 40).map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
    return { ok: false, errors: issues, warnings: [], stats: {}, kind: undefined };
  }
  const d = parsed.data;
  if (fileBase !== undefined && d.id !== fileBase) r.err(`id "${d.id}" must equal the file name "${fileBase}"`);

  switch (d.kind) {
    case 'reading':
      checkReading(d, r);
      break;
    case 'listening':
      checkListening(d, r);
      break;
    case 'vocab-deck': {
      uniqueIds(d.items, 'item', r);
      const terms = new Set<string>();
      for (const it of d.items) {
        const k = it.term.toLowerCase();
        if (terms.has(k)) r.err(`duplicate term "${it.term}"`);
        terms.add(k);
        // Heuristic: some content word of the term (placeholders and pronouns excluded) appears in the example.
        const skip = new Set(['sth', 'something', 'someone', 'somebody', 'sb', 'your', 'one', "one's", 'oneself', 'the', 'and', 'for', 'with', 'from', 'into', 'onto', 'over', 'out', 'off']);
        const words = k.split(/[\s-]+/).filter((w) => w.length >= 3 && !skip.has(w));
        const example = it.example.toLowerCase();
        const used = (words.length ? words : [k]).some((w) => example.includes(w.slice(0, Math.max(3, Math.min(5, w.length - 2)))));
        if (!used) r.warn(`"${it.term}": the example does not seem to use the term`);
      }
      r.stats.items = d.items.length;
      break;
    }
    case 'confused-words':
      uniqueIds(d.items, 'item', r);
      for (const it of d.items) for (const q of it.quiz) if (countMatches(q.sentence, GAP) !== 1) r.err(`"${it.id}": each quiz sentence needs exactly one ____ gap`);
      r.stats.items = d.items.length;
      break;
    case 'spelling':
      uniqueIds(d.items, 'item', r);
      for (const it of d.items) if (it.misspellings.some((x) => x.toLowerCase() === it.word.toLowerCase())) r.err(`"${it.id}": a misspelling equals the correct word`);
      r.stats.items = d.items.length;
      break;
    case 'paraphrase':
      uniqueIds(d.items, 'item', r);
      r.stats.items = d.items.length;
      break;
    case 'grammar-lesson':
      checkExercises(d.exercises, r);
      r.stats.exercises = d.exercises.length;
      break;
    case 'mistakes':
      uniqueIds(d.items, 'item', r);
      // Compare exactly (after trimming): capital letters and apostrophes are legitimate errors to teach.
      for (const it of d.items) if (it.wrong.trim().replace(/\s+/g, ' ') === it.right.trim().replace(/\s+/g, ' ')) r.err(`"${it.id}": wrong and right are identical`);
      r.stats.items = d.items.length;
      break;
    case 'writing-task1':
      uniqueIds(d.items, 'item', r);
      for (const it of d.items) {
        const at = `task "${it.id}"`;
        it.visuals.forEach((v, i) => checkChart(v, `${at} visual ${i + 1}`, r));
        const kinds = it.visuals.map((v) => v.kind);
        const expect: Record<string, string> = { line: 'line', bar: 'bar', pie: 'pie', table: 'table', process: 'process', map: 'maps' };
        if (it.visualType === 'mixed') {
          if (it.visuals.length !== 2 || kinds[0] === kinds[1]) r.err(`${at}: "mixed" needs two visuals of different kinds`);
        } else if (kinds.some((k) => k !== expect[it.visualType])) r.err(`${at}: visualType "${it.visualType}" does not match its visuals (${kinds.join(', ')})`);
        checkWords(it.modelAnswer, 150, 240, `${at} modelAnswer`, r, [160, 210]);
        if (paragraphs(it.modelAnswer).length < 3) r.err(`${at}: modelAnswer needs at least 3 paragraphs separated by blank lines`);
        checkHighlights(it.highlights, it.modelAnswer, at, r);
        if (!/overall|in general|in summary|to summarise|it is clear|it is evident|at first glance|stands out|most striking|as a whole|general trend|main trend|broadly|the main change|the most noticeable|most significant change/i.test(it.modelAnswer)) r.warn(`${at}: the model answer has no obvious overview sentence`);
      }
      r.stats.items = d.items.length;
      break;
    case 'writing-letter':
      uniqueIds(d.items, 'item', r);
      for (const it of d.items) {
        const at = `letter "${it.id}"`;
        checkWords(it.modelAnswer, 150, 240, `${at} modelAnswer`, r, [160, 210]);
        checkHighlights(it.highlights, it.modelAnswer, at, r);
        if (!normalizeForSearch(it.modelAnswer).startsWith(normalizeForSearch(it.salutation).replace(/,$/, ''))) r.err(`${at}: modelAnswer must start with the salutation "${it.salutation}"`);
        const body = it.modelAnswer;
        if (/Sir or Madam/i.test(it.salutation) && !/Yours faithfully/.test(body)) r.err(`${at}: "Dear Sir or Madam" letters close with "Yours faithfully"`);
        if (/^Dear (Mr|Mrs|Ms|Miss|Dr|Professor)\b/.test(it.salutation) && it.tone !== 'informal' && !/Yours sincerely|Kind regards|Best regards/.test(body)) r.err(`${at}: letters to a named person close with "Yours sincerely" (or "Kind regards" when semi-formal)`);
        if (it.tone === 'informal' && /Yours (faithfully|sincerely)/.test(body)) r.err(`${at}: informal letters do not close with "Yours faithfully/sincerely"`);
        if (it.tone === 'formal' && /\b(?:I'm|don't|can't|won't|it's|I've|I'd|isn't|wasn't|didn't)\b/.test(body)) r.warn(`${at}: avoid contractions in a formal letter`);
        if (paragraphs(body).length < 4) r.err(`${at}: a letter needs a salutation, at least two body paragraphs and a sign-off, separated by blank lines`);
      }
      r.stats.items = d.items.length;
      break;
    case 'writing-task2':
      uniqueIds(d.items, 'item', r);
      for (const it of d.items) {
        const at = `essay "${it.id}"`;
        checkWords(it.modelAnswer, 255, 350, `${at} modelAnswer`, r, [265, 325]);
        const paras = paragraphs(it.modelAnswer).length;
        if (paras < 4 || paras > 5) r.err(`${at}: modelAnswer needs 4-5 paragraphs separated by blank lines (found ${paras})`);
        checkHighlights(it.highlights, it.modelAnswer, at, r);
        if (it.band6) {
          const b = it.band6;
          checkWords(b.text, 230, 340, `${at} band6`, r, [250, 310]);
          const bp = paragraphs(b.text).length;
          if (bp < 3 || bp > 6) r.err(`${at} band6: needs 3-6 paragraphs separated by blank lines (found ${bp})`);
          const t = normalizeForSearch(b.text);
          for (const a of b.annotations) if (!t.includes(normalizeForSearch(a.quote))) r.err(`${at} band6: annotation quote "${a.quote}" is not verbatim from the text`);
          for (const a of b.annotations) if (t.split(normalizeForSearch(a.quote)).length > 2) r.warn(`${at} band6: annotation quote "${a.quote}" occurs more than once; quote a longer, unique phrase`);
          for (const a of b.annotations) if (a.type === 'weakness' && !a.fix) r.warn(`${at} band6: weakness "${a.quote}" has no fix`);
          if (!b.annotations.some((a) => a.type === 'weakness')) r.err(`${at} band6: annotate at least one weakness`);
        }
      }
      r.stats.items = d.items.length;
      r.stats.band6 = d.items.filter((it) => it.band6).length;
      break;
    case 'band-samples':
      uniqueIds(d.items, 'item', r);
      for (const it of d.items) {
        const at = `sample set "${it.id}"`;
        const bands = it.samples.map((s) => s.band);
        if (!(bands[0]! < bands[1]! && bands[1]! < bands[2]!)) r.err(`${at}: samples must be ordered from lowest to highest band`);
        it.samples.forEach((s) => {
          const t = normalizeForSearch(s.text);
          for (const a of s.annotations) if (!t.includes(normalizeForSearch(a.quote))) r.err(`${at} band ${s.band}: annotation quote "${a.quote}" is not verbatim from the sample`);
          for (const a of s.annotations) if (a.type === 'weakness' && !a.fix) r.warn(`${at} band ${s.band}: weakness "${a.quote}" has no fix`);
          for (const a of s.annotations) if (t.split(normalizeForSearch(a.quote)).length > 2) r.warn(`${at} band ${s.band}: annotation quote "${a.quote}" occurs more than once in the sample; quote a longer, unique phrase`);
        });
      }
      r.stats.items = d.items.length;
      break;
    case 'speaking-part1':
      uniqueIds(d.items, 'item', r);
      for (const it of d.items) it.questions.forEach((q, i) => checkWords(q.sample, 30, 90, `topic "${it.id}" answer ${i + 1}`, r, [38, 75]));
      r.stats.items = d.items.length;
      r.stats.questions = d.items.reduce((a, it) => a + it.questions.length, 0);
      break;
    case 'cue-cards':
      uniqueIds(d.items, 'item', r);
      for (const it of d.items) {
        const at = `cue card "${it.id}"`;
        if (!/^Describe /.test(it.title)) r.err(`${at}: title must start with "Describe "`);
        checkWords(it.sample, 190, 300, `${at} sample`, r, [205, 280]);
        checkHighlights(it.highlights, it.sample, at, r);
        it.part3.forEach((q, i) => checkWords(q.sample, 50, 130, `${at} part 3 answer ${i + 1}`, r, [55, 115]));
      }
      r.stats.items = d.items.length;
      break;
    case 'pronunciation':
      for (const list of [d.minimalPairs, d.tongueTwisters, d.wordStress, d.shadowing]) if (list) uniqueIds(list, 'item', r);
      {
        const seen = new Map<string, number>();
        for (const w of d.wordStress ?? []) seen.set(w.word.toLowerCase(), (seen.get(w.word.toLowerCase()) ?? 0) + 1);
        for (const w of d.wordStress ?? []) if ((seen.get(w.word.toLowerCase()) ?? 0) > 1 && !w.pos) r.err(`word stress "${w.id}": "${w.word}" appears more than once, so each entry needs "pos"`);
        r.stats.items = (d.minimalPairs?.length ?? 0) + (d.tongueTwisters?.length ?? 0) + (d.wordStress?.length ?? 0) + (d.shadowing?.length ?? 0);
      }
      for (const w of d.wordStress ?? []) {
        if (w.stress >= w.syllables.length) r.err(`word stress "${w.id}": stress index out of range`);
        const joined = w.syllables.join('').toLowerCase().replace(/[^a-z]/g, '');
        if (joined !== w.word.toLowerCase().replace(/[^a-z]/g, '')) r.err(`word stress "${w.id}": syllables must spell the word when joined`);
      }
      break;
    case 'articles':
      uniqueIds(d.items, 'item', r);
      for (const it of d.items) {
        if (wordCount(it.body) < 250) r.err(`article "${it.id}": body is under 250 words`);
        if (/^# /m.test(it.body)) r.err(`article "${it.id}": do not use H1 (#) in the body; start at ##`);
      }
      r.stats.items = d.items.length;
      break;
    case 'faq':
    case 'myths':
    case 'tips':
    case 'study-plans':
      uniqueIds(d.items, 'item', r);
      r.stats.items = d.items.length;
      break;
  }

  const dashes = countEmDashes(d);
  if (dashes) r.warn(`${dashes} em dash(es) found: use commas, colons, semicolons or brackets instead`);

  return { ok: r.errors.length === 0, kind: d.kind, errors: r.errors, warnings: r.warnings, stats: r.stats, data: d };
}

/** Re-export so scripts can format zod issues if they need to. */
export { z };
