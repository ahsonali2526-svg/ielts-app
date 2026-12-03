import { useCallback, useState } from 'react';

/** Width of an element, kept up to date with ResizeObserver where it exists (0 until measured, or without it). */
export function useWidth<T extends HTMLElement>(): [(el: T | null) => (() => void) | undefined, number] {
  const [width, setWidth] = useState(0);
  const ref = useCallback((el: T | null) => {
    if (!el) return undefined;
    const read = () => setWidth(Math.round(el.getBoundingClientRect().width));
    read();
    if (typeof ResizeObserver === 'undefined') return undefined;
    try {
      const observer = new ResizeObserver(read);
      observer.observe(el);
      return () => observer.disconnect();
    } catch {
      return undefined;
    }
  }, []);
  return [ref, width];
}
