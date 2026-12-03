/** Pure number helpers shared by the art logic (no React, no CSS, so scene maths can be used and tested anywhere). */

/** Clamp a number into [min, max]; NaN falls back to min. */
export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}
