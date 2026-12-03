/**
 * One call that says what this device can do with speech, so a screen can choose its layout up front
 * (for example: hide the "live transcript" switch, or show "Open in its own tab to record" inside an iframe).
 * Synchronous, never throws, asks for no permission.
 */
import { getSynth, isEmbedded, isOnline } from './env';
import { canRecogniseWhileRecording, isRecognitionSupported } from './recognition';
import { recorderProblem, type RecorderError } from './recorder';

export interface SpeechSupport {
  /** The browser can read text aloud (voices may still be missing: `loadVoices()` tells you). */
  tts: boolean;
  /** Microphone recording looks possible. Permission is only known once `createRecorder` asks. */
  recorder: boolean;
  /** Why recording cannot work here, ready to show; null when it looks possible. */
  recorderProblem: RecorderError | null;
  /** A live transcript is available (Chrome's needs a connection: see `online`). */
  recognition: boolean;
  /** A live transcript can run during a recording (not on phones, which give the microphone to one or the other). */
  recogniseWhileRecording: boolean;
  /** Running inside another page's frame, where the host decides about the microphone. */
  embedded: boolean;
  /** The browser believes it is online. */
  online: boolean;
}

export function getSpeechSupport(): SpeechSupport {
  const problem = recorderProblem();
  return {
    tts: getSynth() !== null,
    recorder: problem === null,
    recorderProblem: problem,
    recognition: isRecognitionSupported(),
    recogniseWhileRecording: problem === null && canRecogniseWhileRecording(),
    embedded: isEmbedded(),
    online: isOnline(),
  };
}
