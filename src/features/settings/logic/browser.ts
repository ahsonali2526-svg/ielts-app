/**
 * Browser helpers for backups: download a file, copy text, read a chosen file. Each one is feature-detected and
 * wrapped in try/catch, and reports what happened instead of throwing, because the app also runs inside sandboxed
 * iframes and in-app browsers where downloads and the clipboard can be missing or silently blocked.
 */

/** Running inside another page's frame (where downloads may be blocked without any error). */
export function isEmbedded(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true; // reading window.top throws across origins: that is a frame
  }
}

/** Blob URLs and the `download` attribute both exist, so a file download can at least be attempted. */
export function canDownload(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof Blob !== 'undefined' &&
      typeof URL !== 'undefined' &&
      typeof URL.createObjectURL === 'function' &&
      typeof document !== 'undefined' &&
      'download' in document.createElement('a')
    );
  } catch {
    return false;
  }
}

export type DownloadResult = 'downloaded' | 'maybe' | 'unsupported' | 'failed';

/**
 * Save `text` as a file through a Blob URL and a temporary link. `maybe` means the click went through inside a
 * frame, where the host page may have dropped it without telling us: offer the copy fallback alongside.
 */
export function downloadText(text: string, fileName: string, type = 'application/json'): DownloadResult {
  if (!canDownload()) return 'unsupported';
  let url = '';
  try {
    url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.append(link);
    link.click();
    link.remove();
    return isEmbedded() ? 'maybe' : 'downloaded';
  } catch {
    return 'failed';
  } finally {
    // Some browsers read the URL after the click returns: keep it alive a little before freeing it.
    if (url) {
      const done = url;
      setTimeout(() => {
        try {
          URL.revokeObjectURL(done);
        } catch {
          /* already gone */
        }
      }, 10_000);
    }
  }
}

/** Copy text: the async Clipboard API first, then the old selection trick. Resolves whether it worked. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* blocked (iframe without clipboard-write, insecure page): try the fallback */
  }
  return legacyCopy(text);
}

function legacyCopy(text: string): boolean {
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') return false;
  const area = document.createElement('textarea');
  try {
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

/** The text of a chosen file, with a FileReader fallback for browsers without `Blob.text()`. */
export function readFileText(file: Blob): Promise<string> {
  try {
    if (typeof file.text === 'function') return file.text();
  } catch {
    /* fall through to FileReader */
  }
  return new Promise((resolve, reject) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(reader.error ?? new Error('The file could not be read.'));
      reader.readAsText(file);
    } catch (error) {
      reject(error instanceof Error ? error : new Error('The file could not be read.'));
    }
  });
}

/** Smoothly scroll a section into view (instantly under reduced motion). Never throws. */
export function scrollToElement(element: Element | null, reduce: boolean): void {
  if (!element) return;
  try {
    element.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  } catch {
    try {
      element.scrollIntoView();
    } catch {
      /* nothing to scroll */
    }
  }
}
