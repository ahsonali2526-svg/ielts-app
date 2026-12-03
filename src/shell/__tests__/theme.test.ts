import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyAppearance, fontScaleOf, motionAttribute, resolveTheme, THEME_COLORS } from '../theme';

describe('resolveTheme', () => {
  it('honours an explicit choice whatever the system says', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('follows the system for "system" and for junk', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme(undefined, true)).toBe('dark');
    expect(resolveTheme('purple', false)).toBe('light');
  });
});

describe('motionAttribute and fontScaleOf', () => {
  it('only writes the motion overrides', () => {
    expect(motionAttribute('reduce')).toBe('reduce');
    expect(motionAttribute('full')).toBe('full');
    expect(motionAttribute('system')).toBeNull();
    expect(motionAttribute(42)).toBeNull();
  });

  it('snaps text scale to an allowed step', () => {
    expect(fontScaleOf(1)).toBe(1);
    expect(fontScaleOf(1.1)).toBe(1.1);
    expect(fontScaleOf('1.2')).toBe(1.2);
    expect(fontScaleOf(1.5)).toBe(1.2);
    expect(fontScaleOf(1.04)).toBe(1);
    expect(fontScaleOf(NaN)).toBe(1);
    expect(fontScaleOf(null)).toBe(1);
  });
});

function addThemeMetas(): HTMLMetaElement[] {
  return ['light', 'dark'].map((scheme) => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.media = `(prefers-color-scheme: ${scheme})`;
    meta.content = '#000000';
    document.head.appendChild(meta);
    return meta;
  });
}

function resetRoot() {
  const root = document.documentElement;
  delete root.dataset.theme;
  delete root.dataset.motion;
  root.removeAttribute('style');
  for (const meta of Array.from(document.querySelectorAll('meta[name="theme-color"]'))) meta.remove();
}

describe('applyAppearance', () => {
  beforeEach(resetRoot);
  afterEach(resetRoot);

  it('writes theme, motion, text size and every theme-color meta', () => {
    const metas = addThemeMetas();
    const theme = applyAppearance(document, { theme: 'system', motion: 'reduce', fontScale: 1.2 }, true);
    const root = document.documentElement;
    expect(theme).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.motion).toBe('reduce');
    expect(root.style.getPropertyValue('--font-scale')).toBe('1.2');
    for (const meta of metas) expect(meta.content).toBe(THEME_COLORS.dark);
  });

  it('removes overrides when going back to the defaults', () => {
    applyAppearance(document, { theme: 'dark', motion: 'full', fontScale: 1.1 }, false);
    applyAppearance(document, { theme: 'light', motion: 'system', fontScale: 1 }, true);
    const root = document.documentElement;
    expect(root.dataset.theme).toBe('light');
    expect(root.dataset.motion).toBeUndefined();
    expect(root.style.getPropertyValue('--font-scale')).toBe('');
  });
});

/* The inline script in index.html runs before React; it must agree with the functions above. */
describe('index.html pre-paint script', () => {
  const html = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8');
  const match = /<script id="c9-appearance">([\s\S]*?)<\/script>/.exec(html);
  const source = match?.[1] ?? '';

  function runScript(saved: string | null, prefersDark: boolean) {
    resetRoot();
    const metas = addThemeMetas();
    if (saved === null) window.localStorage.removeItem('c9.profile');
    else window.localStorage.setItem('c9.profile', saved);
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: prefersDark && query.includes('dark'), media: query }));
    new Function(source)();
    vi.unstubAllGlobals();
    return metas;
  }

  afterEach(resetRoot);

  it('exists in index.html', () => {
    expect(source).toContain('c9.profile');
  });

  const cases: { name: string; settings: unknown; dark: boolean }[] = [
    { name: 'dark setting on a light system', settings: { theme: 'dark' }, dark: false },
    { name: 'light setting on a dark system', settings: { theme: 'light', fontScale: 1.1 }, dark: true },
    { name: 'system on a dark system', settings: { theme: 'system', motion: 'reduce', fontScale: 1.2 }, dark: true },
    { name: 'system on a light system', settings: { theme: 'system', motion: 'full' }, dark: false },
    { name: 'junk values', settings: { theme: 7, motion: 'fast', fontScale: 'big' }, dark: true },
  ];

  for (const { name, settings, dark } of cases) {
    it(`matches applyAppearance: ${name}`, () => {
      const metas = runScript(JSON.stringify({ state: { settings }, version: 1 }), dark);
      const root = document.documentElement;
      const s = settings as { theme?: unknown; motion?: unknown; fontScale?: unknown };
      const expected = resolveTheme(s.theme, dark);
      expect(root.dataset.theme).toBe(expected);
      expect(root.dataset.motion ?? null).toBe(motionAttribute(s.motion));
      const scale = fontScaleOf(s.fontScale);
      expect(root.style.getPropertyValue('--font-scale')).toBe(scale === 1 ? '' : String(scale));
      for (const meta of metas) expect(meta.content).toBe(THEME_COLORS[expected]);
    });
  }

  it('survives missing, broken and odd saved data', () => {
    for (const saved of [null, '{not json', 'null', '"text"', JSON.stringify({ state: null }), JSON.stringify({ state: { settings: 'x' } })]) {
      expect(() => runScript(saved, true)).not.toThrow();
      expect(document.documentElement.dataset.theme).toBe('dark');
    }
  });

  it('survives storage that throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(() => new Function(source)()).not.toThrow();
    expect(document.documentElement.dataset.theme).toBe('light');
    spy.mockRestore();
  });
});
