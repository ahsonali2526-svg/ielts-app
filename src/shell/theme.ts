/**
 * Appearance rules: which theme, motion and text size the document gets for the learner's settings.
 * `index.html` runs a tiny copy of `resolveTheme` / `fontScaleOf` before first paint (no flash of the wrong theme);
 * `theme.test.ts` runs that inline script against these functions so the two never drift apart.
 */
import type { Settings } from '@/store';

export type ResolvedTheme = 'light' | 'dark';
export type MotionAttribute = 'full' | 'reduce' | null;

/** Browser UI colour per theme: the top of the sky backdrop, so the status bar melts into the page. */
export const THEME_COLORS: Record<ResolvedTheme, string> = { light: '#e3e8ff', dark: '#121a3b' };

/** `system` follows the operating system; anything unknown falls back to the system too. */
export function resolveTheme(setting: unknown, prefersDark: boolean): ResolvedTheme {
  if (setting === 'dark') return 'dark';
  if (setting === 'light') return 'light';
  return prefersDark ? 'dark' : 'light';
}

/** `<html data-motion>`: "full" or "reduce" override the system; `null` (no attribute) follows it. */
export function motionAttribute(setting: unknown): MotionAttribute {
  return setting === 'full' || setting === 'reduce' ? setting : null;
}

/** The allowed text scale nearest to `value` (1, 1.1 or 1.2); junk gives 1. */
export function fontScaleOf(value: unknown): 1 | 1.1 | 1.2 {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 1;
  if (n > 1.15) return 1.2;
  if (n > 1.05) return 1.1;
  return 1;
}

export type Appearance = Pick<Settings, 'theme' | 'motion' | 'fontScale'>;

/**
 * Write the appearance onto a document: `data-theme`, `data-motion`, `--font-scale`, `color-scheme` and every
 * `<meta name="theme-color">`. Returns the theme it applied. Never throws.
 */
export function applyAppearance(doc: Document, appearance: Appearance, prefersDark: boolean): ResolvedTheme {
  const theme = resolveTheme(appearance.theme, prefersDark);
  try {
    const root = doc.documentElement;
    if (root.dataset.theme !== theme) root.dataset.theme = theme;
    const motion = motionAttribute(appearance.motion);
    if (motion) root.dataset.motion = motion;
    else delete root.dataset.motion;
    const scale = fontScaleOf(appearance.fontScale);
    if (scale === 1) root.style.removeProperty('--font-scale');
    else root.style.setProperty('--font-scale', String(scale));
    root.style.colorScheme = theme;
    for (const meta of Array.from(doc.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'))) meta.content = THEME_COLORS[theme];
  } catch {
    /* a locked-down document: keep whatever is there */
  }
  return theme;
}
