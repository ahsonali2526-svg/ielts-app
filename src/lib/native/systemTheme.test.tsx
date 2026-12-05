/**
 * "Auto" theme in the Android app: the phone's own light or dark mode, reported by the SystemTheme plugin (faked
 * here), wins over the WebView's stale prefers-color-scheme, live. In a browser nothing changes.
 */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeController } from '@/shell/ThemeController';
import { useProfile } from '@/store/profile';
import { installSystemTheme, onSystemThemeChange, resetSystemTheme, systemDark, type SystemThemePlugin } from './systemTheme';

class FakeSystemTheme implements SystemThemePlugin {
  dark = false;
  private listeners: ((data: { dark?: unknown }) => void)[] = [];
  get = vi.fn(async () => ({ dark: this.dark }));
  addListener = vi.fn(async (_event: 'change', fn: (data: { dark?: unknown }) => void) => {
    this.listeners.push(fn);
    return { remove: async () => {} };
  });
  /** The phone switches mode (the plugin reports it). */
  switchTo(dark: boolean) {
    this.dark = dark;
    this.listeners.forEach((fn) => fn({ dark }));
  }
}

/** The WebView's media query, which keeps saying light. */
function mediaSaysDark(dark: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: dark && query.includes('prefers-color-scheme: dark'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }));
}

const flush = () => act(async () => {});
const themeNow = () => document.documentElement.dataset.theme;

beforeEach(() => {
  resetSystemTheme();
  mediaSaysDark(false);
  useProfile.getState().updateSettings({ theme: 'system' });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  resetSystemTheme();
  delete document.documentElement.dataset.theme;
});

describe('systemTheme', () => {
  it('has no report in a browser, so the media query decides', () => {
    installSystemTheme();
    expect(systemDark()).toBeNull();
  });

  it('asks the phone at start and follows every switch, telling listeners once per change', async () => {
    const phone = new FakeSystemTheme();
    phone.dark = true;
    const heard = vi.fn();
    onSystemThemeChange(heard);
    installSystemTheme(phone);
    installSystemTheme(phone);
    await flush();
    expect(phone.get).toHaveBeenCalledTimes(1);
    expect(systemDark()).toBe(true);
    phone.switchTo(false);
    phone.switchTo(false);
    expect(systemDark()).toBe(false);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('ignores a report that is not a yes or no', async () => {
    const phone = new FakeSystemTheme();
    installSystemTheme(phone);
    await flush();
    phone.switchTo('maybe' as unknown as boolean);
    expect(systemDark()).toBe(false);
  });
});

describe('ThemeController with the phone report', () => {
  it('turns dark live when the phone does, though the WebView still says light', async () => {
    const phone = new FakeSystemTheme();
    installSystemTheme(phone);
    render(<ThemeController />);
    await flush();
    expect(themeNow()).toBe('light');
    act(() => phone.switchTo(true));
    expect(themeNow()).toBe('dark');
    act(() => phone.switchTo(false));
    expect(themeNow()).toBe('light');
  });

  it('keeps a chosen Light or Dark whatever the phone does', async () => {
    const phone = new FakeSystemTheme();
    installSystemTheme(phone);
    useProfile.getState().updateSettings({ theme: 'light' });
    render(<ThemeController />);
    await flush();
    act(() => phone.switchTo(true));
    expect(themeNow()).toBe('light');
    act(() => useProfile.getState().updateSettings({ theme: 'dark' }));
    act(() => phone.switchTo(false));
    expect(themeNow()).toBe('dark');
  });

  it('follows the media query as before where there is no phone report', () => {
    mediaSaysDark(true);
    render(<ThemeController />);
    expect(themeNow()).toBe('dark');
  });
});
