/**
 * Read a line aloud once each time `key` changes (a new question on screen), when the examiner voice is on.
 * The words are always on screen too, so a blocked or missing voice costs nothing.
 */
import { useEffect, useRef } from 'react';
import type { Examiner } from './useExaminer';

export function useAutoSay(examiner: Examiner, text: string | null | undefined, key: string | number | null, enabled = true): void {
  const said = useRef<string | number | null>(null);
  const sayRef = useRef(examiner.say);
  sayRef.current = examiner.say;
  useEffect(() => {
    if (!enabled || key === null || !text || said.current === key) return;
    said.current = key;
    void sayRef.current(text);
  }, [enabled, key, text]);
}
