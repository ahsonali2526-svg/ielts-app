/**
 * The audio logic against the real listening bank (src/content/data/listening): every set must lay out as a
 * timeline, give each speaker a style, and let the transcript find the evidence for its questions.
 */
import { describe, expect, it } from 'vitest';
import type { ListeningSet } from '@/content';
import { assignVoices, NARRATOR } from '@/lib/speech';
import { buildTimeline } from '../logic/timeline';
import { locateQuote } from '../logic/quote';
import { speakerStyles, styleFor } from '../logic/speakers';

const files = import.meta.glob<{ default: ListeningSet }>('@/content/data/listening/*.json', { eager: true });
const sets = Object.values(files).map((m) => m.default);

describe('the real listening bank', () => {
  it('has sets to test against', () => {
    expect(sets.length).toBeGreaterThan(0);
  });

  it('lays out every set as a contiguous timeline from 0 to 1, introduction first', () => {
    for (const set of sets) {
      const t = buildTimeline(set.script, set.scenario);
      expect(t.length, set.id).toBe(set.script.length + 1);
      expect(t[0]?.index, set.id).toBe(-1);
      expect(t[t.length - 1]?.end, set.id).toBeCloseTo(1, 9);
    }
  });

  it('gives every turn a named, coloured speaker', () => {
    for (const set of sets) {
      const styles = speakerStyles(set.speakers);
      for (const turn of set.script) {
        const style = styleFor(styles, turn.speaker);
        expect(style.index, `${set.id} speaker ${turn.speaker}`).toBeGreaterThanOrEqual(0);
        expect(style.scope).toMatch(/^skill-/);
      }
    }
  });

  it('finds the evidence quote of (almost) every question in the transcript', () => {
    let total = 0;
    const missing: string[] = [];
    for (const set of sets) {
      for (const group of set.groups) {
        for (const item of group.items) {
          if (!item.evidence) continue;
          total += 1;
          if (!locateQuote(set.script, item.evidence)) missing.push(`${set.id} Q${item.n}: ${item.evidence}`);
        }
      }
    }
    expect(total).toBeGreaterThan(100);
    // Evidence is verbatim by the content rules; allow a sliver for quotes that run across two turns.
    expect(missing.length / total, missing.join('\n')).toBeLessThan(0.02);
  });

  it('assigns a voice entry to every speaker and the narrator, even on a device with no voices', () => {
    for (const set of sets) {
      const voices = assignVoices(set.speakers, []);
      for (const s of set.speakers) expect(voices[s.id], set.id).toBeDefined();
      expect(voices[NARRATOR]).toBeDefined();
    }
  });
});
