/**
 * Recordings kept in memory for the life of a screen, so a take can be played back after the VoiceRecorder that
 * made it has unmounted (the recorder revokes its own URL then). Each take gets its own object URL from the blob;
 * replacing a take or leaving the screen revokes it. Nothing is stored on disk.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActivityStats } from '@/lib/speech';

export interface StoredTake {
  /** Object URL for playback; null when there was no audio (practised aloud) or the browser cannot make one. */
  url: string | null;
  seconds: number;
  transcript?: string;
  activity?: ActivityStats | null;
  recorded: boolean;
}

/** What a VoiceRecorder or the simulator recorder hands over. */
export interface TakeInput {
  blob?: Blob | null;
  seconds: number;
  transcript?: string | null;
  activity?: ActivityStats | null;
}

function makeUrl(blob: Blob | null | undefined): string | null {
  if (!blob || blob.size === 0) return null;
  try {
    return typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(blob) : null;
  } catch {
    return null;
  }
}

function revoke(url: string | null | undefined) {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    /* already gone */
  }
}

export interface Takes {
  takes: Readonly<Record<string, StoredTake>>;
  keep: (key: string, input: TakeInput) => StoredTake;
  clear: () => void;
}

export function useTakes(): Takes {
  const [takes, setTakes] = useState<Record<string, StoredTake>>({});
  const urls = useRef(new Map<string, string>());

  useEffect(() => {
    const map = urls.current;
    return () => {
      for (const url of map.values()) revoke(url);
      map.clear();
    };
  }, []);

  const keep = useCallback((key: string, input: TakeInput): StoredTake => {
    const url = makeUrl(input.blob);
    revoke(urls.current.get(key));
    if (url) urls.current.set(key, url);
    else urls.current.delete(key);
    const seconds = Number.isFinite(input.seconds) ? Math.max(0, input.seconds) : 0;
    const take: StoredTake = {
      url,
      seconds,
      transcript: input.transcript?.trim() || undefined,
      activity: input.activity ?? null,
      recorded: Boolean(input.blob && input.blob.size > 0),
    };
    setTakes((prev) => ({ ...prev, [key]: take }));
    return take;
  }, []);

  const clear = useCallback(() => {
    for (const url of urls.current.values()) revoke(url);
    urls.current.clear();
    setTakes({});
  }, []);

  return { takes, keep, clear };
}
