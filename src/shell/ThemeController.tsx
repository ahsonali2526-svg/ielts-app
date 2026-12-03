import { useLayoutEffect } from 'react';
import { useProfile } from '@/store';
import { useMediaQuery } from '@/ui';
import { applyAppearance } from './theme';

/**
 * Keeps `<html>` in step with the learner's appearance settings: theme (live with the OS when set to "system"),
 * motion, text size and the browser theme colour. Renders nothing. Mounted once, at the app root.
 */
export function ThemeController() {
  const theme = useProfile((s) => s.settings.theme);
  const motion = useProfile((s) => s.settings.motion);
  const fontScale = useProfile((s) => s.settings.fontScale);
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');

  // Layout effect: the change lands before the browser paints, so switching never flashes the old theme.
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    applyAppearance(document, { theme, motion, fontScale }, prefersDark);
  }, [theme, motion, fontScale, prefersDark]);

  return null;
}
