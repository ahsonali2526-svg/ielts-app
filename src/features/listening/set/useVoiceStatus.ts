/**
 * Can this device read the recording aloud? Checked before the test starts, so the ready card can say plainly
 * when the set will run in "read the transcript" mode. Every call into the speech layer is safe (it never throws).
 */
import { useEffect, useState } from 'react';
import { isTtsSupported, loadVoices, onVoicesChanged } from '@/lib/speech';

export type VoiceStatus = 'checking' | 'ready' | 'no-voice' | 'unsupported';

export function useVoiceStatus(): VoiceStatus {
  const [status, setStatus] = useState<VoiceStatus>(() => (isTtsSupported() ? 'checking' : 'unsupported'));
  useEffect(() => {
    if (!isTtsSupported()) return undefined;
    let alive = true;
    void loadVoices().then((list) => {
      if (alive) setStatus((s) => (s === 'checking' ? (list.length > 0 ? 'ready' : 'no-voice') : s));
    });
    // Some browsers (Edge, Chrome on first load) list their voices late.
    const off = onVoicesChanged((list) => {
      if (alive && list.length > 0) setStatus('ready');
    });
    return () => {
      alive = false;
      off();
    };
  }, []);
  return status;
}

export const hasAudio = (status: VoiceStatus): boolean => status === 'ready' || status === 'checking';
