export const BADGE_TIERS = ['bronze', 'silver', 'gold', 'diamond'] as const;
export type BadgeTier = (typeof BADGE_TIERS)[number];

export interface TierPalette {
  /** Metallic face: highlight, mid, low. */
  metal: readonly [string, string, string];
  /** The thick coin edge under the face. */
  edge: string;
  /** Groove between the rim and the inner disc. */
  groove: string;
  /** Inner disc gradient (top, bottom). */
  disc: readonly [string, string];
  glyph: string;
  /** Ribbon tails (light, dark). */
  ribbon: readonly [string, string];
}

export const TIER_PALETTES: Record<BadgeTier, TierPalette> = {
  bronze: {
    metal: ['#ffe0bd', '#eba56c', '#c57741'],
    edge: '#8e4c24',
    groove: '#a95e30',
    disc: ['#dc8f58', '#ab5d2e'],
    glyph: '#fff7ee',
    ribbon: ['#38bdf8', '#0284c7'],
  },
  silver: {
    metal: ['#ffffff', '#d7deeb', '#a7b3c9'],
    edge: '#6d7a95',
    groove: '#8794ae',
    disc: ['#a9b7ce', '#74859f'],
    glyph: '#ffffff',
    ribbon: ['#8b7dff', '#5746e0'],
  },
  gold: {
    metal: ['#fff4b8', '#fdcb3a', '#f0a400'],
    edge: '#b56c00',
    groove: '#d58800',
    disc: ['#ffbf30', '#ec8d00'],
    glyph: '#fffdf4',
    ribbon: ['#fb7185', '#e11d48'],
  },
  diamond: {
    metal: ['#e6fcff', '#86d6ff', '#8f8cf9'],
    edge: '#4a42c4',
    groove: '#6c66e6',
    disc: ['#67b9ff', '#7464f1'],
    glyph: '#ffffff',
    ribbon: ['#f3a8ff', '#c026d3'],
  },
};

/** Locked badges take theme-aware greys from art.css so they sit back on both light and dark surfaces. */
export const LOCKED_PALETTE: TierPalette = {
  metal: ['var(--art-lock-1)', 'var(--art-lock-2)', 'var(--art-lock-3)'],
  edge: 'var(--art-lock-edge)',
  groove: 'var(--art-lock-3)',
  disc: ['var(--art-lock-3)', 'var(--art-lock-4)'],
  glyph: 'var(--art-lock-glyph)',
  ribbon: ['var(--art-lock-2)', 'var(--art-lock-3)'],
};

export function tierPalette(tier: string, locked = false): TierPalette {
  if (locked) return LOCKED_PALETTE;
  return Object.hasOwn(TIER_PALETTES, tier) ? TIER_PALETTES[tier as BadgeTier] : TIER_PALETTES.bronze;
}

/** Closed path of a scalloped circle: `n` soft bumps around radius `r`. */
export function scallopPath(cx: number, cy: number, r: number, n: number): string {
  const count = Math.max(3, Math.round(n));
  const chord = 2 * r * Math.sin(Math.PI / count);
  const bump = (chord * 0.62).toFixed(2);
  const pt = (i: number) => {
    const a = (Math.PI * 2 * i) / count - Math.PI / 2;
    return `${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`;
  };
  let d = `M${pt(0)}`;
  for (let i = 1; i <= count; i += 1) d += `A${bump} ${bump} 0 0 1 ${pt(i % count)}`;
  return `${d}Z`;
}
