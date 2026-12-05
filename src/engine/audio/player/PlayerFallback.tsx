/**
 * What the player shows when it cannot speak: no speech engine at all, or no English voice. The activity still
 * works: the learner reads the transcript instead.
 */
import { Download, FileText, Play } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { openVoiceInstall, refreshNativeVoices } from '@/lib/speech/native-tts';
import { Button, cx } from '@/ui';
import { Mascot } from '@/graphics/art';
import type { PlayerSupport } from './useScriptPlayer';

export interface PlayerFallbackProps {
  reason: Extract<PlayerSupport, 'unsupported' | 'no-voice'>;
  onReadTranscript: () => void;
  /** Offered for 'no-voice': some engines still speak with their default voice. */
  onTryAnyway?: () => void;
  className?: string;
}

const COPY = {
  unsupported: {
    title: 'This browser cannot play the recording',
    body: 'Cloud Nine reads the recordings aloud with your browser’s built-in voices, and this browser does not have any. You can read the transcript instead and answer the questions in the same way.',
    tip: 'Chrome, Edge and Safari can all read recordings aloud.',
  },
  'no-voice': {
    title: 'No English voice found on this device',
    body: 'Your browser can speak, but it has not listed an English voice. You can try playing anyway, or read the transcript and answer the questions in the same way.',
    tip: 'On a computer, adding an English voice in your system’s speech settings fixes this for every site.',
  },
} as const;

/** In the Android app the fix is the phone's own speech settings, so the copy and the button say that. */
const PHONE_NO_VOICE = {
  title: 'No English voice found on this phone',
  body: 'Cloud Nine reads recordings aloud with your phone’s text-to-speech voices, and it has not listed an English one yet. Install one below, or read the transcript and answer the questions in the same way.',
  tip: 'In the screen that opens, download an English voice (UK if you can), then come back here.',
} as const;

function isPhoneApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function PlayerFallback({ reason, onReadTranscript, onTryAnyway, className }: PlayerFallbackProps) {
  const phone = reason === 'no-voice' && isPhoneApp();
  const copy = phone ? PHONE_NO_VOICE : COPY[reason];
  return (
    <div className={cx('flex flex-col items-center gap-5 text-center @lg:flex-row @lg:items-start @lg:gap-6 @lg:text-left', className)}>
      <div className="grid size-28 shrink-0 place-items-center rounded-full bg-skill-soft">
        <Mascot mood="think" size={96} />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-lg font-extrabold tracking-tight text-ink @lg:text-xl">{copy.title}</h3>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{copy.body}</p>
        <div className="mt-4 flex flex-col gap-2.5 @md:flex-row @md:flex-wrap @md:justify-center @lg:justify-start">
          <Button variant="skill" icon={FileText} onClick={onReadTranscript}>
            Read the transcript instead
          </Button>
          {phone ? (
            <Button
              variant="soft"
              icon={Download}
              onClick={() => {
                void openVoiceInstall().then(() => refreshNativeVoices());
              }}
            >
              Install an English voice
            </Button>
          ) : null}
          {reason === 'no-voice' && onTryAnyway ? (
            <Button variant="soft" icon={Play} onClick={onTryAnyway}>
              Try playing anyway
            </Button>
          ) : null}
        </div>
        <p className="mt-3 text-sm text-faint">{copy.tip}</p>
      </div>
    </div>
  );
}
