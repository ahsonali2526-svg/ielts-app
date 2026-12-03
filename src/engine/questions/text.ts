/** Pure text helpers for drawing question bodies: [[n]] gaps, sub-headings, bullets, form fields, ____ gaps. */

export type Segment = { kind: 'text'; text: string } | { kind: 'gap'; n: number };

const GAP = /\[\[(\d{1,2})\]\]/g;

/** Split a string into plain text and [[n]] gaps. */
export function splitGaps(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(GAP)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ kind: 'text', text: text.slice(last, at) });
    out.push({ kind: 'gap', n: Number(m[1]) });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}

/** Item numbers of the gaps in a string, in order. */
export function gapNumbers(text: string): number[] {
  return [...text.matchAll(GAP)].map((m) => Number(m[1]));
}

export type BodyLine =
  | { kind: 'heading'; text: string }
  | { kind: 'bullet'; text: string }
  | { kind: 'field'; label: string; text: string }
  | { kind: 'line'; text: string };

/** A "Label: value" line, as on a booking form. The label must be short and contain no gap. */
const FIELD = /^([^:[\]]{1,48}):\s+(.+)$/;

/**
 * Lines of a text body. "# " starts a sub-heading and "- " a bullet. With `fields`, "Label: value" lines become
 * form rows (form and note completion look like the real paper this way).
 */
export function bodyLines(text: string, fields = false): BodyLine[] {
  return text
    .split('\n')
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((line): BodyLine => {
      if (line.startsWith('# ')) return { kind: 'heading', text: line.slice(2).trim() };
      if (line.startsWith('- ') || line.startsWith('• ')) return { kind: 'bullet', text: line.slice(2).trim() };
      const field = fields ? FIELD.exec(line) : null;
      if (field?.[1] && field[2]) return { kind: 'field', label: field[1].trim(), text: field[2].trim() };
      return { kind: 'line', text: line };
    });
}

/** Split a sentence-completion prompt at its ____ gap. Without a gap the input goes at the end. */
export function splitSentence(prompt: string): { before: string; after: string } {
  const m = /_{2,}/.exec(prompt);
  if (!m) return { before: prompt.trimEnd() + ' ', after: '' };
  return { before: prompt.slice(0, m.index), after: prompt.slice(m.index + m[0].length) };
}

/**
 * Width of a typed gap in `ch`. Sized from the longest accepted answer but rounded up to a few fixed steps so the
 * box does not give the exact length away, and grown while the learner types.
 */
export function gapWidth(accepted: readonly string[], value = ''): number {
  const longest = accepted.reduce((max, a) => Math.max(max, a.length), 0);
  const steps = [8, 12, 16, 22];
  const base = steps.find((s) => s >= longest + 2) ?? longest + 2;
  return Math.min(34, Math.max(base, value.length + 2));
}
