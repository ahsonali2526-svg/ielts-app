import { describe, expect, it } from 'vitest';
import { TOPICS } from '@/content/constants';
import { clamp, cloudPath, seeded, sparklePath, starPath } from './shared';
import { MASCOT_MOODS, MOODS, moodSpec } from './mascot/moods';
import { BADGE_GLYPHS, resolveGlyph } from './badge/glyphs';
import { BADGE_TIERS, LOCKED_PALETTE, scallopPath, TIER_PALETTES, tierPalette } from './badge/tiers';
import {
  bandToProgress, type Box, CLIMB_BANDS, CLIMB_SCENE, CLIMB_WAYPOINTS, climbObstacles, climbPoint, climbTrail, formatBand,
  MARKER_HEAD, reachedIndex, tagBox, tagSide,
} from './scenes/climb';
import { starPoints } from './scenes/parts';
import { LEVEL_TIERS, levelTier } from './LevelEmblem';
import { TOPIC_STYLES, topicStyle } from './TopicArt';
import { streakText } from './Flames';
import { LEVELS } from '@/lib/gamification';

describe('shared helpers', () => {
  it('clamps and treats NaN as the minimum', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.4, 0, 1)).toBe(0.4);
    expect(clamp(Number.NaN, 2, 9)).toBe(2);
  });

  it('seeded() is deterministic and stays in [0, 1)', () => {
    const a = seeded(42);
    const b = seeded(42);
    const c = seeded(43);
    const seqA = Array.from({ length: 50 }, () => a());
    const seqB = Array.from({ length: 50 }, () => b());
    const seqC = Array.from({ length: 50 }, () => c());
    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    for (const v of seqA) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('builds closed sparkle, star and cloud paths with finite numbers', () => {
    for (const d of [sparklePath(10, 10, 5), starPath(12, 12, 9), cloudPath(0, 0, 100, 60), cloudPath(5, 7, 30, 12)]) {
      expect(d.startsWith('M')).toBe(true);
      expect(d.endsWith('Z')).toBe(true);
      expect(d).not.toMatch(/NaN|undefined|Infinity/);
    }
    expect(sparklePath(10, 10, 5)).toContain('M10 5');
    // a five-point star has ten vertices
    expect(starPath(0, 0, 10).split('L')).toHaveLength(10);
  });

  it('scales the cloud outline into the requested box', () => {
    const nums = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    const big = nums(cloudPath(0, 0, 200, 120));
    const small = nums(cloudPath(0, 0, 100, 60));
    expect(Math.max(...big)).toBeLessThanOrEqual(200);
    expect(big[0]).toBeCloseTo((small[0] ?? 0) * 2, 5);
    // the outline starts on the bottom edge of the box
    expect(nums(cloudPath(10, 20, 100, 60)).slice(0, 2)).toEqual([28, 80]);
  });
});

describe('mascot moods', () => {
  it('has a full spec for every mood', () => {
    expect(MASCOT_MOODS).toHaveLength(13);
    for (const mood of MASCOT_MOODS) {
      const spec = MOODS[mood];
      expect(spec.eyes).toHaveLength(2);
      expect(spec.arms).toHaveLength(2);
      expect(spec.gaze.every((n) => Math.abs(n) <= 3)).toBe(true);
    }
  });

  it('falls back to the happy face for unknown moods, including prototype keys', () => {
    expect(moodSpec('nope')).toBe(MOODS.happy);
    expect(moodSpec(undefined)).toBe(MOODS.happy);
    expect(moodSpec('toString')).toBe(MOODS.happy);
    expect(moodSpec('sleep')).toBe(MOODS.sleep);
  });

  it('gives each mood a distinct look', () => {
    const looks = new Set(MASCOT_MOODS.map((m) => JSON.stringify(MOODS[m])));
    // listen and happy share a face (the headphones make the difference); everything else differs
    expect(looks.size).toBeGreaterThanOrEqual(MASCOT_MOODS.length - 2);
  });
});

describe('badges', () => {
  it('supports the 25 documented glyphs and falls back to the star', () => {
    expect(BADGE_GLYPHS).toHaveLength(25);
    expect(new Set(BADGE_GLYPHS).size).toBe(25);
    for (const g of BADGE_GLYPHS) expect(resolveGlyph(g)).toBe(g);
    expect(resolveGlyph('unicorn')).toBe('star');
    expect(resolveGlyph('')).toBe('star');
    expect(resolveGlyph('constructor')).toBe('star');
  });

  it('has a palette per tier and a separate locked palette', () => {
    expect(BADGE_TIERS).toEqual(['bronze', 'silver', 'gold', 'diamond']);
    for (const tier of BADGE_TIERS) {
      expect(tierPalette(tier)).toBe(TIER_PALETTES[tier]);
      expect(tierPalette(tier, true)).toBe(LOCKED_PALETTE);
    }
    expect(tierPalette('platinum')).toBe(TIER_PALETTES.bronze);
    const faces = BADGE_TIERS.map((t) => TIER_PALETTES[t].metal.join());
    expect(new Set(faces).size).toBe(4);
  });

  it('draws one bump per scallop', () => {
    const d = scallopPath(60, 52, 40, 14);
    expect((d.match(/A/g) ?? []).length).toBe(14);
    expect(d.startsWith('M60.00 12.00')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    // silly counts are clamped to a triangle instead of producing NaN
    expect(scallopPath(0, 0, 10, 0)).not.toMatch(/NaN/);
    expect((scallopPath(0, 0, 10, 1).match(/A/g) ?? []).length).toBe(3);
  });
});

describe('climb path', () => {
  it('starts on the ground and ends on the summit', () => {
    const first = CLIMB_WAYPOINTS[0];
    const last = CLIMB_WAYPOINTS[CLIMB_WAYPOINTS.length - 1];
    expect(climbPoint(0)).toEqual(first);
    expect(climbPoint(1)).toEqual(last);
    expect(climbPoint(-3)).toEqual(first);
    expect(climbPoint(7)).toEqual(last);
    expect(climbPoint(Number.NaN)).toEqual(first);
  });

  it('puts each whole band exactly on its stepping stone', () => {
    expect(CLIMB_BANDS).toHaveLength(CLIMB_WAYPOINTS.length);
    CLIMB_BANDS.forEach((band, i) => {
      if (band === null) return;
      expect(climbPoint(bandToProgress(band))).toEqual(CLIMB_WAYPOINTS[i]);
    });
  });

  it('maps bands to progress with clamping', () => {
    expect(bandToProgress(3)).toBe(0);
    expect(bandToProgress(0)).toBe(0);
    expect(bandToProgress(6)).toBe(0.5);
    expect(bandToProgress(9)).toBe(1);
    expect(bandToProgress(12)).toBe(1);
    expect(bandToProgress(6.5)).toBeCloseTo(3.5 / 6, 10);
  });

  it('climbs: the path never dips far below a straight walk and keeps inside the scene', () => {
    let prevY = Number.POSITIVE_INFINITY;
    for (let i = 0; i <= 60; i += 1) {
      const p = climbPoint(i / 60);
      expect(p.x).toBeGreaterThan(20);
      expect(p.x).toBeLessThan(460);
      expect(p.y).toBeGreaterThan(40);
      expect(p.y).toBeLessThan(290);
      // altitude gain is monotonic within a small spline overshoot
      expect(p.y).toBeLessThan(prevY + 6);
      prevY = p.y;
    }
  });

  it('counts reached stones', () => {
    expect(reachedIndex(0)).toBe(0);
    expect(reachedIndex(bandToProgress(4))).toBe(1);
    expect(reachedIndex(bandToProgress(6.5))).toBe(3);
    expect(reachedIndex(bandToProgress(7))).toBe(4);
    expect(reachedIndex(1)).toBe(6);
    expect(reachedIndex(99)).toBe(6);
  });

  it('builds a partial trail that ends where the marker stands', () => {
    expect(climbTrail(0, 0)).toBe('');
    expect(climbTrail(0.6, 0.2)).toBe('');
    const half = climbTrail(0, 0.5);
    const at = climbPoint(0.5);
    const start = CLIMB_WAYPOINTS[0] ?? { x: Number.NaN, y: Number.NaN };
    expect(half.startsWith(`M${start.x.toFixed(1)} ${start.y.toFixed(1)}`)).toBe(true);
    expect(half.endsWith(`L${at.x.toFixed(1)} ${at.y.toFixed(1)}`)).toBe(true);
    expect(climbTrail(0, 1).split('L').length).toBeGreaterThan(climbTrail(0, 0.5).split('L').length);
  });

  it('keeps the band tag inside the frame and off the summit and flag, wherever Nimbus stands', () => {
    const obstacles = climbObstacles();
    const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    for (let i = 0; i <= 120; i += 1) {
      const at = climbPoint(i / 120);
      const box = tagBox(at, tagSide(at));
      expect(box.x).toBeGreaterThanOrEqual(8);
      expect(box.y).toBeGreaterThanOrEqual(8);
      expect(box.x + box.w).toBeLessThanOrEqual(CLIMB_SCENE.w - 8);
      expect(box.y + box.h).toBeLessThanOrEqual(CLIMB_SCENE.h - 8);
      for (const o of obstacles) expect(hit(box, o)).toBe(false);
    }
  });

  it('puts the tag above Nimbus low down and beside him at the summit', () => {
    expect(tagSide(climbPoint(0))).toBe('above');
    expect(tagSide(climbPoint(bandToProgress(5)))).toBe('above');
    expect(tagSide(climbPoint(1))).not.toBe('above');
    const at = { x: 200, y: 200 };
    const above = tagBox(at, 'above');
    expect(above.y + above.h).toBeLessThan(at.y - MARKER_HEAD);
    expect(tagBox(at, 'right').x).toBeGreaterThan(at.x);
    expect(tagBox(at, 'left').x + tagBox(at, 'left').w).toBeLessThan(at.x);
  });

  it('formats bands in halves', () => {
    expect(formatBand(6.5)).toBe('6.5');
    expect(formatBand(7)).toBe('7');
    expect(formatBand(6.74)).toBe('6.5');
    expect(formatBand(6.75)).toBe('7');
    expect(formatBand(11)).toBe('9');
  });
});

describe('star field', () => {
  it('is deterministic and stays inside its box', () => {
    const a = starPoints(7, 40, 600, 300);
    expect(a).toEqual(starPoints(7, 40, 600, 300));
    expect(a).not.toEqual(starPoints(8, 40, 600, 300));
    expect(a).toHaveLength(40);
    for (const s of a) {
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThanOrEqual(600);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeLessThanOrEqual(300);
      expect(s.r).toBeGreaterThan(0.5);
      expect([0, 1, 2]).toContain(s.phase);
    }
    expect(starPoints(1, -5, 10, 10)).toEqual([]);
    expect(starPoints(1, 2.9, 10, 10)).toHaveLength(2);
  });
});

describe('level tiers', () => {
  it('changes look every few levels', () => {
    expect(levelTier(1).name).toBe('Meadow');
    expect(levelTier(3).name).toBe('Meadow');
    expect(levelTier(4).name).toBe('Hills');
    expect(levelTier(7).name).toBe('Peaks');
    expect(levelTier(10).name).toBe('Peaks');
    expect(levelTier(11).name).toBe('Clouds');
    expect(levelTier(15).name).toBe('Sunrise');
    expect(levelTier(19).name).toBe('Sunrise');
    expect(levelTier(20).name).toBe('Stars');
    expect(levelTier(999).name).toBe('Stars');
  });

  it('fits the game: every tier is reachable and the last level wears the crown', () => {
    const levels = LEVELS.map((l) => l.level);
    const top = Math.max(...levels);
    expect(levelTier(top).top).toBe('crown');
    expect(levelTier(top).index).toBe(LEVEL_TIERS.length - 1);
    // only the very last level is crowned, so reaching it still feels special
    expect(levelTier(top - 1).top).not.toBe('crown');
    const used = new Set(levels.map((lv) => levelTier(lv).index));
    expect(used.size).toBe(LEVEL_TIERS.length);
  });

  it('survives bad input', () => {
    expect(levelTier(0)).toBe(LEVEL_TIERS[0]);
    expect(levelTier(-4)).toBe(LEVEL_TIERS[0]);
    expect(levelTier(Number.NaN)).toBe(LEVEL_TIERS[0]);
    expect(levelTier(6.9).name).toBe('Hills');
  });

  it('keeps tiers ordered and indexed', () => {
    LEVEL_TIERS.forEach((tier, i) => {
      expect(tier.index).toBe(i);
      if (i > 0) expect(tier.from).toBeGreaterThan(LEVEL_TIERS[i - 1]?.from ?? 0);
    });
  });
});

describe('streak text', () => {
  it('fits any streak into three characters', () => {
    expect(streakText(0)).toBe('0');
    expect(streakText(7.9)).toBe('7');
    expect(streakText(999)).toBe('999');
    expect(streakText(1000)).toBe('1k+');
    expect(streakText(2600)).toBe('2k+');
    expect(streakText(1e9)).toBe('9k+');
    expect(streakText(-3)).toBe('0');
    expect(streakText(Number.NaN)).toBe('0');
    expect(streakText(Number.POSITIVE_INFINITY)).toBe('0');
    for (const n of [0, 5, 42, 365, 999, 1000, 54321]) expect(streakText(n).length).toBeLessThanOrEqual(3);
  });
});

describe('topic styles', () => {
  it('covers every content topic exactly', () => {
    expect(Object.keys(TOPIC_STYLES).sort()).toEqual([...TOPICS].sort());
  });

  it('gives each topic its own gradient', () => {
    const gradients = TOPICS.map((t) => `${TOPIC_STYLES[t].from}-${TOPIC_STYLES[t].to}`);
    expect(new Set(gradients).size).toBe(TOPICS.length);
    for (const t of TOPICS) {
      expect(TOPIC_STYLES[t].from).toMatch(/^#[0-9a-f]{6}$/);
      expect(TOPIC_STYLES[t].to).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('uses a different pictogram for every topic', () => {
    expect(new Set(TOPICS.map((t) => TOPIC_STYLES[t].icon)).size).toBe(TOPICS.length);
  });

  it('falls back to a neutral tile', () => {
    const neutral = topicStyle('made-up');
    expect(neutral).toBe(topicStyle(''));
    expect(neutral).toBe(topicStyle('hasOwnProperty'));
    expect(TOPICS.every((t) => topicStyle(t) !== neutral)).toBe(true);
  });
});
