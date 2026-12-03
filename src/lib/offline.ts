/**
 * Registers the build's offline service worker (dist/sw.js). Production only, feature-detected, and silent on
 * failure: sandboxed iframes, file:// and private windows simply run without it.
 */
export function registerOffline(): void {
  if (!import.meta.env.PROD) return;
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    if (!window.isSecureContext || location.protocol === 'file:') return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => undefined);
    });
  } catch {
    // Storage or worker access can throw in locked-down embeds; the app works without offline caching.
  }
}
