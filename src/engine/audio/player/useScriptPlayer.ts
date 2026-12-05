/**
 * The ScriptPlayer's brain: plays the script's recording when the app ships one (made at build time, see
 * scripts/audio), otherwise loads the device's voices and gives each speaker one (respecting the learner's accent and
 * speed settings). It owns the session (recorded or spoken) and turns its events into React state. The view components only render the
 * `ScriptPlayerModel` this returns, so every state can also be drawn on its own (see demo/StateGallery.tsx).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  assignVoices,
  describeVoice,
  estimateScriptSeconds,
  findRecordedScript,
  getAudioManifestNow,
  isTtsSupported,
  loadAudioManifest,
  loadVoices,
  NARRATOR,
  onVoicesChanged,
  RecordedScriptSession,
  ScriptSession,
  type AudioManifest,
  type ManifestVoice,
  type ScriptState,
  type SpeakerVoice,
  type TtsError,
} from '@/lib/speech';
import { useProfile } from '@/store';
import { useLatestRef, useRouteChange, useStableArray } from '../hooks';
import { accentLabel, preferredAccent, speakerStyles, type ScriptSpeaker, type SpeakerStyle } from '../logic/speakers';
import { buildTimeline, rateFor, skipTarget, type Speed, type TimelineSegment } from '../logic/timeline';

export type PlayerMode = 'exam' | 'practice';
/** checking = recordings or voices still loading; no-voice = no recording and the engine lists no English voice. */
export type PlayerSupport = 'checking' | 'ready' | 'no-voice' | 'unsupported';
export type FallbackReason = 'unsupported' | 'no-voice' | 'error';

export interface ScriptPlayerOptions {
  scenario?: string | null;
  speakers: readonly ScriptSpeaker[];
  script: readonly { speaker: string; text: string }[];
  mode: PlayerMode;
  onEnded?: () => void;
  onTurn?: (index: number) => void;
  onFallback?: (reason: FallbackReason) => void;
  autoStart?: boolean;
}

export interface PlayerActions {
  /** Exam gate / first play. Call from a click. */
  start: () => void;
  toggle: () => void;
  restart: () => void;
  skip: (direction: -1 | 1) => void;
  seek: (index: number) => void;
  playFrom: (index: number) => void;
  pause: () => void;
  stop: () => void;
  setSpeed: (speed: Speed) => void;
  openTranscript: () => void;
  closeTranscript: () => void;
  /** Play even though no English voice was listed (some engines still speak with their default). */
  tryAnyway: () => void;
  /** Exam fallback: the learner has finished reading the transcript. */
  finishReading: () => void;
}

export interface ScriptPlayerModel {
  mode: PlayerMode;
  support: PlayerSupport;
  state: ScriptState;
  /** Exam: the gate has been passed. Practice: playback has begun at least once. */
  started: boolean;
  /** Turn at the playhead (-1 = introduction), null before anything has played. */
  turn: number | null;
  progress: number;
  error: TtsError | null;
  speed: Speed;
  estimatedSeconds: number;
  timeline: TimelineSegment[];
  styles: Record<string, SpeakerStyle>;
  /** Speaker id (and 'narrator') -> "British voice", "Default voice". */
  voiceLabels: Record<string, string>;
  /** Playing the recording shipped with the app (not the device's voices). */
  recorded: boolean;
  transcriptOpen: boolean;
  readingDone: boolean;
  actions: PlayerActions;
}

export function voiceLabel(entry: SpeakerVoice | undefined): string {
  if (!entry?.voice) return 'Default voice';
  const accent = accentLabel(describeVoice(entry.voice).accent);
  return accent ? `${accent} voice` : 'English voice';
}

/** "British voice" for a recorded speaker. */
export function recordedVoiceLabel(voice: ManifestVoice | undefined): string {
  const accent = accentLabel(voice?.accent);
  return accent ? `${accent} voice` : 'Recorded voice';
}

/** What both kinds of session offer the player. */
type Playback = Pick<ScriptSession, 'state' | 'play' | 'pause' | 'stop' | 'seekTo' | 'setRate' | 'destroy'>;

const sameTurn = (a: { speaker: string; text: string }, b: { speaker: string; text: string }) => a.speaker === b.speaker && a.text === b.text;
const sameSpeaker = (a: ScriptSpeaker, b: ScriptSpeaker) =>
  a.id === b.id && a.name === b.name && a.role === b.role && a.gender === b.gender && a.accent === b.accent;

export function useScriptPlayer(options: ScriptPlayerOptions): ScriptPlayerModel {
  const { scenario = null, mode, autoStart = false } = options;
  // Equal content keeps its identity, so a parent that rebuilds these arrays never restarts the recording.
  const speakers = useStableArray(options.speakers, sameSpeaker);
  const script = useStableArray(options.script, sameTurn);
  const onTurn = useLatestRef(options.onTurn);
  const onEnded = useLatestRef(options.onEnded);
  const onFallback = useLatestRef(options.onFallback);
  const baseRate = useProfile((s) => s.settings.ttsRate);
  const accentSetting = useProfile((s) => s.settings.ttsAccent);

  const [support, setSupport] = useState<PlayerSupport>(() => (isTtsSupported() ? 'checking' : 'unsupported'));
  const [voiceList, setVoiceList] = useState<SpeechSynthesisVoice[]>([]);
  const [state, setState] = useState<ScriptState>('idle');
  const [turn, setTurn] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<TtsError | null>(null);
  const [speed, setSpeedState] = useState<Speed>('1');
  const [started, setStarted] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [readingDone, setReadingDone] = useState(false);
  const [built, setBuilt] = useState(0);
  // Recordings: undefined while the manifest loads, then the manifest or null (none in this build).
  const [manifest, setManifest] = useState<AudioManifest | null | undefined>(getAudioManifestNow);
  const [recordingFailed, setRecordingFailed] = useState(false);
  /** After a recording fails, the spoken session picks up at this turn. */
  const resumeAt = useRef<number | null>(null);

  useEffect(() => {
    if (manifest !== undefined) return undefined;
    let alive = true;
    void loadAudioManifest().then((m) => {
      if (alive) setManifest(m);
    });
    return () => {
      alive = false;
    };
  }, [manifest]);

  const recording = useMemo(() => (manifest ? findRecordedScript(manifest, { scenario, speakers, script }) : null), [manifest, scenario, speakers, script]);
  const useRecording = recording !== null && !recordingFailed;
  // With a recording the device's voices do not matter; while the manifest loads, wait rather than show "no voice".
  const modelSupport: PlayerSupport = useRecording ? 'ready' : manifest === undefined && support !== 'ready' ? 'checking' : support;

  const session = useRef<Playback | null>(null);
  const live = useRef({ turn, progress, started, speed, baseRate, support: modelSupport });
  live.current = { turn, progress, started, speed, baseRate, support: modelSupport };

  // Voices arrive late (or never): listen, but never swap voices under a recording that is already playing.
  useEffect(() => {
    if (!isTtsSupported()) return undefined;
    let alive = true;
    void loadVoices().then((list) => {
      if (!alive) return;
      setVoiceList(list);
      setSupport((s) => (s === 'checking' ? (list.length > 0 ? 'ready' : 'no-voice') : s));
    });
    const off = onVoicesChanged((list) => {
      if (!alive || list.length === 0 || live.current.started) return;
      setVoiceList(list);
      setSupport((s) => (s === 'checking' || s === 'no-voice' ? 'ready' : s));
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  const voices = useMemo(() => assignVoices(speakers, voiceList, preferredAccent(accentSetting)), [speakers, voiceList, accentSetting]);
  const timeline = useMemo(() => buildTimeline(script, scenario), [script, scenario]);
  const styles = useMemo(() => speakerStyles(speakers), [speakers]);
  const estimatedSeconds = useMemo(() => {
    const rate = rateFor(baseRate, speed);
    // The constructors have no side effects: they only measure.
    if (useRecording && recording) return new RecordedScriptSession({ turns: script, narrator: scenario, clips: recording.clips, rate }).estimatedSeconds;
    return estimateScriptSeconds(script, { narrator: scenario, voices, rate });
  }, [script, scenario, voices, baseRate, speed, useRecording, recording]);
  const voiceLabels = useMemo(() => {
    const out: Record<string, string> = {};
    if (useRecording && recording) {
      for (const s of speakers) out[s.id] = recordedVoiceLabel(recording.voices[s.id]);
      out[NARRATOR] = recordedVoiceLabel(recording.voices[NARRATOR]);
      return out;
    }
    for (const s of speakers) out[s.id] = voiceLabel(voices[s.id]);
    out[NARRATOR] = voiceLabel(voices[NARRATOR]);
    return out;
  }, [speakers, voices, useRecording, recording]);

  const canBuild = useRecording || support === 'ready' || support === 'no-voice';
  useEffect(() => {
    if (!canBuild) return undefined;
    const events = {
      onTurn: (index: number) => {
        setTurn(index);
        onTurn.current?.(index);
      },
      onProgress: setProgress,
      onState: (next: ScriptState) => {
        setState(next);
        if (next === 'playing') setError(null);
        if (next === 'idle') {
          // stop() rewinds to the very start: exam mode shows its gate again rather than a "Carry on" that
          // would quietly begin from the top.
          setTurn(null);
          setStarted(false);
        }
      },
      onEnd: () => onEnded.current?.(),
      onError: (e: TtsError) => {
        setError(e);
        if (e.code === 'unsupported') setSupport('unsupported');
        // Blocked for want of a tap (autoStart without a gesture): show the start gate again.
        if (e.code === 'not-allowed') setStarted(false);
        // The recording would not play on this device: read the rest aloud from the same turn instead.
        if (e.code === 'failed' && useRecording) {
          resumeAt.current = live.current.turn;
          setRecordingFailed(true);
        }
      },
    };
    const rate = rateFor(live.current.baseRate, live.current.speed);
    const s: Playback =
      useRecording && recording
        ? new RecordedScriptSession({ turns: script, narrator: scenario, clips: recording.clips, rate, ...events })
        : new ScriptSession({ turns: script, voices, narrator: scenario, rate, ...events });
    session.current = s;
    setState('idle');
    setProgress(0);
    setTurn(null);
    const pickUp = resumeAt.current;
    resumeAt.current = null;
    if (pickUp !== null) s.seekTo(pickUp);
    setBuilt((n) => n + 1);
    return () => {
      s.destroy();
      if (session.current === s) session.current = null;
    };
  }, [canBuild, useRecording, recording, script, scenario, voices, onTurn, onEnded]);

  useEffect(() => {
    session.current?.setRate(rateFor(baseRate, speed));
  }, [baseRate, speed]);

  // A different recording (or a new screen around the same one) starts fresh: gate, transcript and "finished
  // reading" all reset. Voices arriving late do not count as new content.
  const resetForNewContent = () => {
    session.current?.stop();
    setStarted(false);
    setTranscriptOpen(false);
    setReadingDone(false);
    setError(null);
  };
  const content = useRef({ script, scenario, speakers });
  useEffect(() => {
    const before = content.current;
    if (before.script === script && before.scenario === scenario && before.speakers === speakers) return;
    content.current = { script, scenario, speakers };
    setRecordingFailed(false);
    resumeAt.current = null;
    setStarted(false);
    setTranscriptOpen(false);
    setReadingDone(false);
    setError(null);
  }, [script, scenario, speakers]);

  useRouteChange(resetForNewContent);

  const actions = useMemo<PlayerActions>(() => {
    const play = () => {
      setStarted(true);
      setError(null);
      session.current?.play();
    };
    return {
      start: play,
      toggle: () => {
        const s = session.current;
        if (!s) return;
        if (s.state === 'playing') s.pause();
        else play();
      },
      restart: () => {
        session.current?.stop();
        play();
      },
      skip: (direction) => {
        const s = session.current;
        if (!s) return;
        const { turn: at, progress: p } = live.current;
        const target = skipTarget(timeline, at ?? timeline[0]?.index ?? 0, p, direction);
        if (target !== null) s.seekTo(target);
      },
      seek: (index) => session.current?.seekTo(index),
      playFrom: (index) => {
        const s = session.current;
        if (!s) return;
        s.seekTo(index);
        if (s.state !== 'playing') play();
      },
      pause: () => session.current?.pause(),
      stop: () => session.current?.stop(),
      setSpeed: setSpeedState,
      openTranscript: () => {
        session.current?.pause();
        setTranscriptOpen(true);
        const s = live.current.support;
        onFallback.current?.(s === 'unsupported' ? 'unsupported' : s === 'no-voice' ? 'no-voice' : 'error');
      },
      closeTranscript: () => setTranscriptOpen(false),
      tryAnyway: () => {
        setSupport('ready');
        play();
      },
      finishReading: () => {
        setReadingDone(true);
        onEnded.current?.();
      },
    };
  }, [timeline, onEnded, onFallback]);

  // autoStart: begin as soon as the session exists (the caller mounted us from a tap, so speech is allowed).
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoStart || autoStarted.current || built === 0 || live.current.support !== 'ready') return;
    autoStarted.current = true;
    actions.start();
  }, [autoStart, built, actions]);

  return { mode, support: modelSupport, state, started, turn, progress, error, speed, estimatedSeconds, timeline, styles, voiceLabels, recorded: useRecording, transcriptOpen, readingDone, actions };
}
