/** DOM helpers that turn the browser selection into character spans of the passage paragraphs. */
import type { Span } from '../highlight';

/** Characters of `root`'s text that come before the point (node, offset). */
function offsetIn(root: HTMLElement, node: Node, offset: number): number {
  const range = document.createRange();
  range.selectNodeContents(root);
  try {
    range.setEnd(node, offset);
  } catch {
    return 0;
  }
  return range.toString().length;
}

/** For every paragraph the range touches: the selected [start, end) inside it, keyed by its data-para id. */
export function spansFromRange(container: HTMLElement, range: Range): Record<string, Span> {
  const out: Record<string, Span> = {};
  for (const el of container.querySelectorAll<HTMLElement>('[data-para]')) {
    const key = el.dataset.para;
    if (!key || !range.intersectsNode(el)) continue;
    const length = (el.textContent ?? '').length;
    const start = el.contains(range.startContainer) ? offsetIn(el, range.startContainer, range.startOffset) : 0;
    const end = el.contains(range.endContainer) ? offsetIn(el, range.endContainer, range.endOffset) : length;
    // Skip what is only whitespace at either end of a drag.
    const text = (el.textContent ?? '').slice(start, end);
    const lead = text.length - text.trimStart().length;
    const trail = text.length - text.trimEnd().length;
    if (end - trail > start + lead) out[key] = [start + lead, end - trail];
  }
  return out;
}

/** The live, non-empty selection inside `container`, if any. */
export function currentRange(container: HTMLElement): Range | null {
  try {
    const selection = window.getSelection?.();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
    const range = selection.getRangeAt(0);
    if (!container.contains(range.commonAncestorContainer)) return null;
    return range;
  } catch {
    return null;
  }
}

export function clearSelection() {
  try {
    window.getSelection?.()?.removeAllRanges();
  } catch {
    /* nothing to clear */
  }
}

/** Where to float the toolbar: the selection's box, else the container's top. */
export function anchorRect(range: Range | null, fallback: HTMLElement): { top: number; bottom: number; left: number; width: number } {
  try {
    const rect = range && typeof range.getBoundingClientRect === 'function' ? range.getBoundingClientRect() : fallback.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, left: rect.left, width: rect.width };
  } catch {
    return { top: 0, bottom: 0, left: 0, width: 0 };
  }
}

/** Touch screens draw their own copy / select menu above a selection, so our button goes below it there. */
export function isCoarsePointer(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}
