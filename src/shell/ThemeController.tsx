import { useLayoutEffect, useSyncExternalStore } from 'react';
import { onSystemThemeChange, systemDark } from '@/lib/native/systemTheme';
import { useProfile } from '@/store';
import { useMediaQuery } from '@/ui';
import { syncSystemBars } from './systemBars';
import { applyAppearance } from './theme';

/**
 * Keeps `<html>` in step with the learner's appearance settings: theme (live with the OS when set to "system"),
 * motion, text size, the browser theme colour and, in the Android app, the colour of the status bar icons. "Auto"
 * follows the phone live there too, through `@/lib/native/systemTheme`. Renders nothing. Mounted once, at the app root.
 */
export function ThemeController() {
  const theme = useProfile((s) => s.settings.theme);
  const motion = useProfile((s) => s.settings.motion);
  const fontScale = useProfile((s) => s.settings.fontScale);
  const mediaDark = useMediaQuery('(prefers-color-scheme: dark)');
  // In the Android app the WebView does not notice the phone switching mode while open: the app reports it instead.
  const phoneDark = useSyncExternalStore(onSystemThemeChange, systemDark, () => null);
  const prefersDark = phoneDark ?? mediaDark;

  // Layout effect: the change lands before the browser paints, so switching never flashes the old theme.
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    syncSystemBars(applyAppearance(document, { theme, motion, fontScale }, prefersDark));
  }, [theme, motion, fontScale, prefersDark]);

  return null;
}
