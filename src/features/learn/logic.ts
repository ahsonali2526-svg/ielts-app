/**
 * Pure helpers behind the Learn hub: strategy lessons grouped by skill, the linking-words deck, the games in hub
 * order and small counts. No React here, so it is all unit-tested.
 */
import type { ArticleEntry, DeckEntry } from '@/content';
import { SKILL_META, type SkillKey, type SkillScopeKey } from '@/ui';

export interface StrategyGroup {
  /** The article's section, e.g. "reading". */
  skill: string;
  label: string;
  scope: SkillScopeKey;
  articles: ArticleEntry[];
}

const SKILL_ORDER: readonly string[] = ['listening', 'reading', 'writing', 'speaking'];

function isSkillKey(value: string): value is SkillKey {
  return Object.prototype.hasOwnProperty.call(SKILL_META, value);
}

function titleCase(slug: string): string {
  const text = slug.replace(/[-_]+/g, ' ').trim();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : 'Other';
}

/**
 * Guide articles that teach one question type, grouped by the skill they belong to: Listening, Reading, Writing,
 * Speaking first, any other section after them (alphabetical). Articles keep manifest order inside a group.
 */
export function strategyGroups(articles: readonly ArticleEntry[]): StrategyGroup[] {
  const groups = new Map<string, ArticleEntry[]>();
  for (const article of articles) {
    if (!article.questionType) continue;
    const skill = article.section || 'other';
    const list = groups.get(skill);
    if (list) list.push(article);
    else groups.set(skill, [article]);
  }
  const rank = (skill: string) => {
    const i = SKILL_ORDER.indexOf(skill);
    return i === -1 ? SKILL_ORDER.length : i;
  };
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([skill, list]) => ({
      skill,
      label: isSkillKey(skill) ? SKILL_META[skill].label : titleCase(skill),
      scope: isSkillKey(skill) ? skill : 'guide',
      articles: list,
    }));
}

/** How many strategy lessons the learner has read (`done['guide/<id>']`). */
export function strategyRead(groups: readonly StrategyGroup[], done: Readonly<Record<string, number | undefined>>): { read: number; total: number } {
  let read = 0;
  let total = 0;
  for (const group of groups) {
    for (const article of group.articles) {
      total += 1;
      if (done[`guide/${article.id}`] !== undefined) read += 1;
    }
  }
  return { read, total };
}

/** The linking-words decks (the first opens from the hub) and their word total. */
export function linkingDecks(decks: readonly DeckEntry[]): { first: DeckEntry | null; words: number; count: number } {
  const list = decks.filter((d) => d.category === 'linking');
  return { first: list[0] ?? null, words: list.reduce((n, d) => n + Math.max(0, d.count), 0), count: list.length };
}

/** Games in hub order: the daily challenge first, the rest as listed. */
export function gamesInHubOrder<G extends { id: string }>(games: readonly G[], dailyId: string): G[] {
  const daily = games.filter((g) => g.id === dailyId);
  return [...daily, ...games.filter((g) => g.id !== dailyId)];
}

/** Sum of `count` across content packs (confused pairs, spelling words, ...). */
export function sumCounts(list: readonly { count: number }[]): number {
  return list.reduce((n, e) => n + (Number.isFinite(e.count) && e.count > 0 ? e.count : 0), 0);
}

/** "1 word", "12 words", British number formatting. */
export function plural(n: number, word: string, many = `${word}s`): string {
  return `${n.toLocaleString('en-GB')} ${n === 1 ? word : many}`;
}
