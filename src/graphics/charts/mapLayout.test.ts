import { describe, expect, it } from 'vitest';
import { boxesOverlap, type Box } from './geometry';
import { describeMap, layoutMap, lineWidthPx } from './mapLayout';
import { mapsPair, parkAnswers, parkMap } from './demo/samples';
import type { MapSpec } from './types';

const townMaps: MapSpec[] = mapsPair.kind === 'maps' ? mapsPair.maps.map((m) => m.spec) : [];
const allMaps = [...townMaps, parkMap];

/** Names that sit on a drawn mark: the compass rose, a pictogram or (optionally) a letter badge. */
function markClashes(spec: MapSpec, width: number, withBadges: boolean): string[] {
  const L = layoutMap(spec, width);
  const s = L.scale;
  const marks: { what: string; box: Box }[] = [];
  if (L.compass) marks.push({ what: 'compass', box: { x: L.compass.x - L.compass.r, y: L.compass.y - L.compass.r - 16, w: L.compass.r * 2, h: L.compass.r * 2 + 16 } });
  spec.features.forEach((f, i) => {
    if (f.kind === 'point' && !L.hiddenPoints.has(i)) {
      marks.push({ what: f.icon, box: { x: f.x * s - L.iconRadius, y: f.y * s - L.iconRadius, w: L.iconRadius * 2, h: L.iconRadius * 2 } });
    }
  });
  if (withBadges) for (const b of L.badges) marks.push({ what: `badge ${b.letter}`, box: { x: b.x - L.badgeSize / 2, y: b.y - L.badgeSize / 2, w: L.badgeSize, h: L.badgeSize } });
  const out: string[] = [];
  for (const l of L.labels) for (const m of marks) if (boxesOverlap(l.box, m.box, -1)) out.push(`${width}px: ${l.lines.join(' ')} on ${m.what}`);
  return out;
}

function labelClashes(spec: MapSpec, width: number, answers?: Record<string, string>): string[] {
  const L = layoutMap(spec, width, { answers });
  const out: string[] = [];
  for (let i = 0; i < L.labels.length; i += 1) {
    for (let j = i + 1; j < L.labels.length; j += 1) {
      const a = L.labels[i];
      const b = L.labels[j];
      if (a && b && boxesOverlap(a.box, b.box)) out.push(`${a.lines.join(' ')} / ${b.lines.join(' ')}`);
    }
  }
  return out;
}

describe('layoutMap', () => {
  it('scales map units to pixels for the real width', () => {
    const L = layoutMap(parkMap, 500);
    expect(L.width).toBe(500);
    expect(L.scale).toBe(5);
    expect(L.height).toBe(Math.round(parkMap.height * 5));
  });

  it('keeps type legible on a phone and caps it on a desktop', () => {
    expect(layoutMap(parkMap, 296).fontSize).toBeGreaterThanOrEqual(12);
    expect(layoutMap(parkMap, 1200).fontSize).toBeLessThanOrEqual(14.5);
    expect(layoutMap(parkMap, 296).badgeSize).toBeGreaterThanOrEqual(26);
  });

  it('puts one badge on every lettered feature, as a percentage for the overlay', () => {
    const L = layoutMap(parkMap, 600);
    expect(L.badges.map((b) => b.letter).sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    for (const b of L.badges) {
      expect(b.left).toBeGreaterThan(0);
      expect(b.left).toBeLessThan(100);
      expect(b.top).toBeGreaterThan(0);
      expect(b.top).toBeLessThan(100);
    }
    // Lettered points show the badge instead of their pictogram.
    expect(L.hiddenPoints.size).toBe(2);
  });

  it('hides badges when letters are off', () => {
    expect(layoutMap(parkMap, 600, { showLetters: false }).badges).toHaveLength(0);
  });

  it('names roads, rivers and paths along their line', () => {
    const L = layoutMap(parkMap, 800);
    const keys = L.labels.filter((l) => l.kind === 'line').map((l) => l.lines[0]);
    expect(keys).toEqual(expect.arrayContaining(['Railway', 'Park Road', 'Mill Stream', 'Lime Walk']));
    const stream = L.labels.find((l) => l.lines[0] === 'Mill Stream');
    expect(stream?.italic).toBe(true);
    expect(Math.abs(stream?.angle ?? 0)).toBeLessThanOrEqual(90);
  });

  it('places every label inside the frame', () => {
    for (const spec of allMaps) {
      for (const width of [330, 480, 1000]) {
        const L = layoutMap(spec, width);
        for (const l of L.labels) {
          expect(l.box.x).toBeGreaterThanOrEqual(0);
          expect(l.box.y).toBeGreaterThanOrEqual(0);
          expect(l.box.x + l.box.w).toBeLessThanOrEqual(L.width + 0.5);
          expect(l.box.y + l.box.h).toBeLessThanOrEqual(L.height + 0.5);
        }
      }
    }
  });

  it('keeps names from colliding on the sample maps, phone to desktop', () => {
    for (const spec of allMaps) {
      for (const width of [330, 360, 480, 520, 700, 1000]) expect(labelClashes(spec, width)).toEqual([]);
    }
  });

  it('keeps names off the compass, the pictograms and the letter badges, phone to desktop', () => {
    // Regression: on a 390px phone the compass sat on the car park and hid half its name, "Bridge Road" ran over
    // the bridge pictogram and "Toilets" ran under a tree. The label-to-label test above could not see these.
    for (const spec of allMaps) {
      for (const width of [320, 326, 360, 400, 480, 520, 700, 1000]) expect(markClashes(spec, width, true)).toEqual([]);
      // A 360px phone with a padded card (296px): the compass and pictograms stay clear even there.
      expect(markClashes(spec, 296, false)).toEqual([]);
    }
  });

  it('keeps the compass off buildings and named ground, preferring the top right on a near tie', () => {
    for (const spec of allMaps) {
      for (const width of [296, 326, 360, 700]) {
        const L = layoutMap(spec, width);
        const c = L.compass;
        if (!c) throw new Error('compass missing');
        const rose = { x: c.x - c.r, y: c.y - c.r, w: c.r * 2, h: c.r * 2 };
        for (const f of spec.features) {
          if ((f.kind === 'area' && f.label) || f.kind === 'building') {
            expect(boxesOverlap(rose, { x: f.x * L.scale, y: f.y * L.scale, w: f.w * L.scale, h: f.h * L.scale })).toBe(false);
          }
        }
      }
      const phone = layoutMap(spec, 326).compass;
      expect(phone && phone.x > 326 / 2 && phone.y < 60).toBe(true);
    }
  });

  it('lets a road name step aside of a pictogram that sits on the road', () => {
    const old = townMaps[0];
    if (!old) throw new Error('sample missing');
    const L = layoutMap(old, 326);
    const road = L.labels.find((l) => l.lines[0] === 'Bridge Road');
    expect(road?.kind).toBe('line');
    expect(Math.abs(Math.abs(road?.angle ?? 0) - 90)).toBeLessThan(1);
  });

  it('grows a building a little so its name fits inside, but never across a road', () => {
    const today = townMaps[1];
    if (!today) throw new Error('sample missing');
    const L = layoutMap(today, 330);
    const index = today.features.findIndex((f) => f.kind === 'building' && f.label === 'Sports centre');
    const box = L.buildings.get(index);
    const f = today.features[index];
    if (!box || !f || f.kind !== 'building') throw new Error('building missing');
    expect(box.h).toBeGreaterThan(f.h * L.scale);
    expect(L.labels.find((l) => l.lines.join(' ') === 'Sports centre')?.kind).toBe('building');
  });

  it('sets the compass in a corner, clear of the names', () => {
    const L = layoutMap(parkMap, 600);
    const c = L.compass;
    expect(c).not.toBeNull();
    if (!c) return;
    const nearX = c.x < L.width * 0.2 || c.x > L.width * 0.8;
    const nearY = c.y < L.height * 0.25 || c.y > L.height * 0.75;
    expect(nearX && nearY).toBe(true);
    const rose = { x: c.x - c.r, y: c.y - c.r - 16, w: c.r * 2, h: c.r * 2 + 16 };
    for (const l of L.labels) expect(boxesOverlap(l.box, rose)).toBe(false);
    expect(layoutMap({ ...parkMap, compass: false }, 600).compass).toBeNull();
  });

  it('shows review answers as pills when they fit, and hands them to a list when they do not', () => {
    const wide = layoutMap(parkMap, 1000, { answers: parkAnswers });
    expect(wide.answersInline).toBe(true);
    expect(wide.labels.filter((l) => l.kind === 'answer')).toHaveLength(8);
    expect(labelClashes(parkMap, 1000, parkAnswers)).toEqual([]);

    const narrow = layoutMap(parkMap, 296, { answers: parkAnswers });
    expect(narrow.answersInline).toBe(false);
    expect(narrow.labels.some((l) => l.kind === 'answer')).toBe(false);
    expect(layoutMap(parkMap, 600).answersInline).toBe(false);
  });

  it('is pure: the same input gives the same layout', () => {
    expect(JSON.stringify(layoutMap(parkMap, 420).labels)).toBe(JSON.stringify(layoutMap(parkMap, 420).labels));
  });
});

describe('lineWidthPx', () => {
  it('keeps roads and rivers visible at any scale', () => {
    expect(lineWidthPx({ kind: 'road', points: [[0, 0], [1, 1]] }, 1)).toBe(5);
    expect(lineWidthPx({ kind: 'road', points: [[0, 0], [1, 1]], width: 4 }, 5)).toBe(20);
    expect(lineWidthPx({ kind: 'river', points: [[0, 0], [1, 1]] }, 0.5)).toBe(6);
  });
});

describe('describeMap', () => {
  it('lists the names and the letters to choose from', () => {
    const text = describeMap(parkMap);
    expect(text).toContain('Boating lake');
    expect(text).toContain('Positions to choose from: A, B, C, D, E, F, G, H.');
    expect(describeMap(parkMap, false)).not.toContain('Positions');
  });
});
