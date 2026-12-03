/** Pure helpers for the band-sample viewer: level choice, annotated paragraphs and examiner-comment rows. */
import { findPhraseRanges, paragraphSpans, segmentText } from '@/engine/writing';

export type AnnotationType = 'strength' | 'weakness';

export interface Annotation {
  quote: string;
  type: AnnotationType;
  note: string;
  fix?: string;
}

export interface AnnotatedPiece {
  text: string;
  /** Index into the annotation list, or null for plain text. */
  note: number | null;
}

export interface AnnotatedParagraph {
  start: number;
  pieces: AnnotatedPiece[];
  /** Annotations whose quote starts in this paragraph, in reading order. */
  notes: number[];
}

/**
 * Split a sample answer into paragraphs with its annotations marked. Quotes are found the way the content
 * validator matches them (case, quotes and dashes folded). `missing` lists annotations whose quote is not found,
 * so their notes can still be shown under the answer.
 */
export function annotate(text: string, annotations: readonly Annotation[]): { paragraphs: AnnotatedParagraph[]; missing: number[] } {
  const ranges = findPhraseRanges(text, annotations.map((a) => a.quote));
  const found = new Set(ranges.map((r) => r.phraseIndex));
  const paragraphs = paragraphSpans(text).map((span) => {
    const segments = segmentText(text, ranges, span.start, span.end);
    return {
      start: span.start,
      pieces: segments.map((s) => ({ text: s.text, note: s.range ? s.range.phraseIndex : null })),
      notes: ranges.filter((r) => r.start >= span.start && r.start < span.end).map((r) => r.phraseIndex),
    };
  });
  const missing = annotations.map((_, i) => i).filter((i) => !found.has(i));
  return { paragraphs, missing };
}

/** The level to show from `?level=`: 0 (weakest) when missing or out of range. */
export function levelFromParam(value: string | null, count: number): number {
  if (value === null || !/^\d+$/.test(value)) return 0;
  const n = Number(value);
  return n >= 0 && n < count ? n : 0;
}

/** "Lower", "Middle", "Higher" for three levels; plain numbers otherwise. */
export function levelName(index: number, count: number): string {
  if (count === 3) return ['Lower', 'Middle', 'Higher'][index] ?? `Level ${index + 1}`;
  return `Level ${index + 1}`;
}

export function countTypes(annotations: readonly Annotation[]): { strength: number; weakness: number } {
  let strength = 0;
  let weakness = 0;
  for (const a of annotations) {
    if (a.type === 'strength') strength += 1;
    else weakness += 1;
  }
  return { strength, weakness };
}

export type CommentKey = 'task' | 'coherence' | 'lexical' | 'grammar';

export interface CommentRow {
  key: CommentKey;
  code: string;
  label: string;
}

/** Examiner-comment rows in the official order. Letters (General Training Task 1) use Task Achievement. */
export function commentRows(task: 'task2' | 'letter'): CommentRow[] {
  return [
    task === 'letter' ? { key: 'task', code: 'TA', label: 'Task Achievement' } : { key: 'task', code: 'TR', label: 'Task Response' },
    { key: 'coherence', code: 'CC', label: 'Coherence and Cohesion' },
    { key: 'lexical', code: 'LR', label: 'Lexical Resource' },
    { key: 'grammar', code: 'GRA', label: 'Grammatical Range and Accuracy' },
  ];
}

/** "5.5 to 6.5: answer the exact question." -> { step: "5.5 to 6.5", text: "Answer the exact question." } */
export function splitTakeaway(line: string): { step: string | null; text: string } {
  const m = /^\s*(\d(?:\.5)?\s*(?:to|->|→|-)\s*\d(?:\.5)?)\s*:\s*(.+)$/s.exec(line);
  if (!m || !m[1] || !m[2]) return { step: null, text: line.trim() };
  const text = m[2].trim();
  return { step: m[1].replace(/\s*(?:->|→|-)\s*/, ' to '), text: `${text.charAt(0).toUpperCase()}${text.slice(1)}` };
}
