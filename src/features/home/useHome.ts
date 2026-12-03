/**
 * Store wiring for the dashboard: gathers everything the pure logic needs into one memoised `HomeCtx`, plus the
 * resolved theme (the hero sky changes with it).
 */
import { useEffect, useMemo, useState } from 'react';
import { manifest } from '@/content';
import { useBands, useProfile, useProgress, useQuests, useSrs, useSrsSummary } from '@/store';
import type { HomeCtx, SrsInfo } from './logic/types';

export function useHomeCtx(): HomeCtx {
  const attempts = useProgress((s) => s.attempts);
  const best = useProgress((s) => s.best);
  const done = useProgress((s) => s.done);
  const drafts = useProgress((s) => s.drafts);
  const inProgress = useProgress((s) => s.inProgress);
  const module = useProfile((s) => s.profile.module);
  const targetBand = useProfile((s) => s.profile.targetBand);
  const cards = useSrs((s) => s.cards);
  const summary = useSrsSummary();
  const quests = useQuests();
  const bands = useBands();

  const decks = useMemo(() => {
    const ids = new Set<string>();
    for (const key of Object.keys(cards)) {
      const slash = key.indexOf('/');
      if (slash > 0) ids.add(key.slice(0, slash));
    }
    return ids;
  }, [cards]);

  const srs = useMemo<SrsInfo>(
    () => ({ total: summary.total, learned: summary.review + summary.mastered, due: summary.due, decks }),
    [summary, decks],
  );

  return useMemo(
    () => ({ bank: manifest, module, attempts, best, done, drafts, inProgress, srs, quests, bands, targetBand }),
    [module, attempts, best, done, drafts, inProgress, srs, quests, bands, targetBand],
  );
}

function readDark(): boolean {
  try {
    return document.documentElement.dataset.theme === 'dark';
  } catch {
    return false;
  }
}

/** True while `<html data-theme="dark">` is set (the shell writes it from the theme setting). */
export function useIsDark(): boolean {
  const [dark, setDark] = useState(readDark);
  useEffect(() => {
    setDark(readDark());
    if (typeof MutationObserver === 'undefined') return undefined;
    const observer = new MutationObserver(() => setDark(readDark()));
    try {
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch {
      return undefined;
    }
    return () => observer.disconnect();
  }, []);
  return dark;
}
