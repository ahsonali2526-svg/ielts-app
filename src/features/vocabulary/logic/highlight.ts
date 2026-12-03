/**
 * Split an example sentence around the word it illustrates (or an inflected form of it), so cards can highlight it.
 */
import type { VocabItem } from '@/content';
import { findTerm } from '@/engine/exercises';

export interface TextPart {
  text: string;
  hit: boolean;
}

export function highlightParts(text: string, term: string, pos: VocabItem['pos']): TextPart[] {
  if (!text) return [];
  let index = -1;
  let length = 0;
  const found = findTerm(term, pos, text);
  if (found) {
    index = found.index;
    length = found.text.length;
  } else {
    // Fall back to a plain, case-insensitive match of the term as written.
    const at = term.trim() ? text.toLowerCase().indexOf(term.trim().toLowerCase()) : -1;
    if (at >= 0) {
      index = at;
      length = term.trim().length;
    }
  }
  if (index < 0) return [{ text, hit: false }];
  const parts: TextPart[] = [];
  if (index > 0) parts.push({ text: text.slice(0, index), hit: false });
  parts.push({ text: text.slice(index, index + length), hit: true });
  if (index + length < text.length) parts.push({ text: text.slice(index + length), hit: false });
  return parts;
}
