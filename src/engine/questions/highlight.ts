/** Pure range maths for passage highlighting: [start, end) character spans inside one paragraph. */

export type Span = readonly [number, number];

/** Sort and merge overlapping or touching spans; drop empty ones. */
export function mergeSpans(spans: readonly Span[]): Span[] {
  const sorted = spans.filter(([a, b]) => b > a).map(([a, b]): Span => [a, b]).sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const [a, b] of sorted) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** True when every character of `span` is already highlighted. */
export function isCovered(spans: readonly Span[], span: Span): boolean {
  return mergeSpans(spans).some(([a, b]) => a <= span[0] && b >= span[1]);
}

/** Remove `span` from the highlighted spans. */
export function subtractSpan(spans: readonly Span[], span: Span): Span[] {
  const [s, e] = span;
  return mergeSpans(spans).flatMap(([a, b]): Span[] => {
    if (b <= s || a >= e) return [[a, b]];
    const parts: Span[] = [];
    if (a < s) parts.push([a, s]);
    if (b > e) parts.push([e, b]);
    return parts;
  });
}

export interface TextPiece {
  text: string;
  start: number;
  marked: boolean;
  flash: boolean;
}

/** Cut a paragraph into pieces at every highlight and flash boundary. */
export function pieces(text: string, spans: readonly Span[], flash?: Span | null): TextPiece[] {
  const cuts = new Set<number>([0, text.length]);
  const merged = mergeSpans(spans);
  for (const [a, b] of merged) cuts.add(Math.max(0, Math.min(text.length, a))).add(Math.max(0, Math.min(text.length, b)));
  if (flash) cuts.add(Math.max(0, Math.min(text.length, flash[0]))).add(Math.max(0, Math.min(text.length, flash[1])));
  const points = [...cuts].sort((a, b) => a - b);
  const out: TextPiece[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i] ?? 0;
    const b = points[i + 1] ?? a;
    if (b <= a) continue;
    out.push({
      text: text.slice(a, b),
      start: a,
      marked: merged.some(([s, e]) => s <= a && e >= b),
      flash: Boolean(flash && flash[0] <= a && flash[1] >= b),
    });
  }
  return out;
}
