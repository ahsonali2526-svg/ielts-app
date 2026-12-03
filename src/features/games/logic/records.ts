/** Per-game records for the hub and intro cards, read from the progress store's attempts and bests. Pure. */

export interface RecordAttemptLike {
  kind: string;
  refId: string;
  at: number;
  correct?: number;
  total?: number;
  mode?: string;
  detail?: Record<string, unknown>;
}

export interface GameRecord {
  /** Best accuracy (0..1) from the store's `best`, or null when never played. */
  pct: number | null;
  plays: number;
  /** Highest points seen in the kept attempts (older attempts lose their detail), or null. */
  bestScore: number | null;
  /** Most stars in one round, from the kept attempts. */
  bestStars: number;
  lastAt: number | null;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function gameRecord(
  gameId: string,
  attempts: readonly RecordAttemptLike[],
  best: Readonly<Record<string, { pct: number; at: number; count: number } | undefined>>,
): GameRecord {
  const b = best[`game/${gameId}`];
  let bestScore: number | null = null;
  let bestStars = 0;
  let plays = 0;
  let lastAt: number | null = null;
  for (const a of attempts) {
    if (a.kind !== 'game' || a.refId !== gameId) continue;
    plays += 1;
    lastAt = Math.max(lastAt ?? 0, a.at);
    const score = num(a.detail?.score);
    if (score !== null) bestScore = Math.max(bestScore ?? 0, score);
    const stars = num(a.detail?.stars);
    if (stars !== null) bestStars = Math.max(bestStars, stars);
  }
  return {
    pct: b ? b.pct : null,
    plays: Math.max(plays, b?.count ?? 0),
    bestScore,
    bestStars: Math.min(3, bestStars),
    lastAt: lastAt ?? b?.at ?? null,
  };
}

/** Total game rounds played (kept attempts). */
export function gamesPlayed(attempts: readonly RecordAttemptLike[]): number {
  return attempts.filter((a) => a.kind === 'game').length;
}
