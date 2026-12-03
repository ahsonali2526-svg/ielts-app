/**
 * In the Android app the status and navigation bars sit over the page (edge to edge), so their icons must follow the
 * app's own theme, not the phone's: dark icons on the light theme, light icons on the dark one. Browsers style their
 * own bars from `<meta name="theme-color">`, so this does nothing there. Never throws.
 */
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import type { ResolvedTheme } from './theme';

export function syncSystemBars(theme: ResolvedTheme): void {
  try {
    if (!Capacitor.isNativePlatform()) return;
    // SystemBarsStyle.Light means dark icons for a light page; Dark means light icons for a dark page.
    void SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
  } catch {
    /* an older app shell without the plugin: the bars keep the phone's own style */
  }
}
