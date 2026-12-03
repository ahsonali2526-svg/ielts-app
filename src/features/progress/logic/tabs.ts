/** The five progress tabs and how they appear in the URL (`/progress?tab=mistakes`). Pure. */
export const PROGRESS_TABS = ['overview', 'skills', 'history', 'mistakes', 'achievements'] as const;
export type ProgressTab = (typeof PROGRESS_TABS)[number];

export const TAB_LABEL: Record<ProgressTab, string> = {
  overview: 'Overview',
  skills: 'Skills',
  history: 'History',
  mistakes: 'Mistakes',
  achievements: 'Achievements',
};

/** Unknown or missing values open the overview. "badges" is accepted as a friendly alias. */
export function parseTab(value: string | null | undefined): ProgressTab {
  const key = (value ?? '').trim().toLowerCase();
  if (key === 'badges') return 'achievements';
  return (PROGRESS_TABS as readonly string[]).includes(key) ? (key as ProgressTab) : 'overview';
}

/** Search string for a tab plus any extra params; the overview drops `tab` so `/progress` stays clean. */
export function tabSearch(tab: ProgressTab, extra: Record<string, string | null | undefined> = {}): string {
  const params = new URLSearchParams();
  if (tab !== 'overview') params.set('tab', tab);
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  const text = params.toString();
  return text ? `?${text}` : '';
}
