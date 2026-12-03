/**
 * Paraphrasing techniques: the content describes each item's technique in free text ("synonyms + passive voice");
 * this sorts them into the six families IELTS teachers name, for the landing screen's overview. Pure.
 */
export type TechniqueFamily = 'synonyms' | 'word-form' | 'voice' | 'structure' | 'linkers' | 'numbers';

export const TECHNIQUE_META: Record<TechniqueFamily, { label: string; blurb: string }> = {
  synonyms: { label: 'Synonyms', blurb: 'Swap words for ones with the same meaning: “many” to “a large number of”.' },
  'word-form': { label: 'Word forms', blurb: 'Change the part of speech: “grow” to “growth”, “careful” to “carefully”.' },
  voice: { label: 'Active and passive', blurb: 'Turn the sentence around: “Studies show” to “It has been shown”.' },
  structure: { label: 'Sentence structure', blurb: 'Rebuild clauses, move the subject or turn a clause into a phrase.' },
  linkers: { label: 'Linking words', blurb: 'Swap connectors that mean the same: “although” to “while”, “but” to “yet”.' },
  numbers: { label: 'Numbers', blurb: 'Say figures another way: “one third” to “33 per cent”.' },
};

export const TECHNIQUE_ORDER: readonly TechniqueFamily[] = ['synonyms', 'word-form', 'voice', 'structure', 'linkers', 'numbers'];

const RULES: readonly [TechniqueFamily, RegExp][] = [
  ['synonyms', /synonym/i],
  ['word-form', /\b(word form|noun|verb|adjective|adverb|nominal)/i],
  ['voice', /\b(passive|active|impersonal)/i],
  ['structure', /\b(clause|structure|restructur|recast|subject|causative|phrase|negative|sentence|order|comparison|comparative)/i],
  ['linkers', /\b(linker|linking|connector|although|while|but|yet|despite|whereas|because|since|so|however|therefore|conjunction)\b/i],
  ['numbers', /\b(number|numbers|per ?cent|percentage|fraction|figure|third|half|quarter)/i],
];

/** Families named in one technique description (at least one: "structure" when nothing else matches). */
export function techniqueFamilies(technique: string): TechniqueFamily[] {
  // The examples in brackets ("synonyms (but → yet)") would trigger every rule; judge the names only.
  const names = technique.replace(/\([^)]*\)/g, ' ');
  const found = RULES.filter(([, re]) => re.test(names)).map(([family]) => family);
  return found.length > 0 ? found : ['structure'];
}

/** How many items use each family, in display order, families with no items left out. */
export function countTechniques(techniques: readonly string[]): { family: TechniqueFamily; count: number }[] {
  const counts = new Map<TechniqueFamily, number>();
  for (const t of techniques) for (const f of techniqueFamilies(t)) counts.set(f, (counts.get(f) ?? 0) + 1);
  return TECHNIQUE_ORDER.filter((f) => (counts.get(f) ?? 0) > 0).map((family) => ({ family, count: counts.get(family) ?? 0 }));
}
