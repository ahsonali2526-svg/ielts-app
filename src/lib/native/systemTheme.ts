/**
 * The phone's own light or dark mode, for the "Auto" theme in the Android app.
 *
 * The app handles a light/dark switch without restarting its screen (that would lose the learner's place), and the
 * WebView then keeps reporting the old `prefers-color-scheme`. The app's SystemTheme plugin
 * (android/.../SystemThemePlugin.java) reports the real mode instead: once at start, then on every change.
 * `systemDark()` is that report, or null where there is none (a browser, or before the first answer), in which case
 * the media query decides as before.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export interface SystemThemePlugin {
  get(): Promise<{ dark?: unknown }>;
  addListener(event: 'change', fn: (data: { dark?: unknown }) => void): Promise<PluginListenerHandle>;
}

let dark: boolean | null = null;
const listeners = new Set<() => void>();

function set(value: unknown): void {
  if (typeof value !== 'boolean' || value === dark) return;
  dark = value;
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      /* one bad listener must not stop the others */
    }
  });
}

/** The phone's mode as the app last heard it (null: no report, use the media query). */
export function systemDark(): boolean | null {
  return dark;
}

/** Called whenever the report changes. Returns the unsubscribe function. */
export function onSystemThemeChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

let installed = false;

/** Start listening (Android app only; a browser keeps using the media query). Safe to call twice. */
export function installSystemTheme(plugin?: SystemThemePlugin): void {
  if (installed) return;
  try {
    if (!plugin && (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android')) return;
    installed = true;
    const phone = plugin ?? registerPlugin<SystemThemePlugin>('SystemTheme');
    // Listen first, so a switch while the first answer is on its way is not lost.
    void phone.addListener('change', (data) => set(data?.dark)).catch(() => undefined);
    void phone
      .get()
      .then((data) => {
        if (dark === null) set(data?.dark);
      })
      .catch(() => undefined);
  } catch {
    /* an older app shell without the plugin: the media query decides */
  }
}

/** Forget everything (tests only). */
export function resetSystemTheme(): void {
  dark = null;
  installed = false;
  listeners.clear();
}
