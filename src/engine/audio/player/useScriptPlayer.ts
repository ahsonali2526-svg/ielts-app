/**
 * The ScriptPlayer's brain: loads voices, gives each speaker one (respecting the learner's accent and speed
 * settings), owns the ScriptSession and turns its events into React state. The view components only render the
 * `ScriptPlayerModel` this returns, so every state can also be drawn on its own (see demo/StateGallery.tsx).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  assignVoices,
  describeVoice,
  estimateScriptSeconds,
  isTtsSupported,
  loadVoices,
  NARRATOR,
  onVoicesChanged,
  ScriptSession,
  type ScriptState,
  type SpeakerVoice,
  type TtsError,
} from '@/lib/speech';
import { useProfile } from '@/store';
import { useLatestRef, useRouteChange, useStableArray } from '../hooks';
import { accentLabel, preferredAccent, speakerStyles, type ScriptSpeaker, type SpeakerStyle } from '../logic/speakers';
import { buildTimeline, rateFor, skipTarget, type Speed, type TimelineSegment } from '../logic/timeline';

export type PlayerMode = 'exam' | 'practice';
/** checking = voices still loading; no-voice = the engine lists no English voice. */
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
  transcriptOpen: boolean;
  readingDone: boolean;
  actions: PlayerActions;
}

export function voiceLabel(entry: SpeakerVoice | undefined): string {
  if (!entry?.voice) return 'Default voice';
  const accent = accentLabel(describeVoice(entry.voice).accent);
  return accent ? `${accent} voice` : 'English voice';
}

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

  const session = useRef<ScriptSession | null>(null);
  const live = useRef({ turn, progress, started, speed, baseRate, support });
  live.current = { turn, progress, started, speed, baseRate, support };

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
  const estimatedSeconds = useMemo(() => estimateScriptSeconds(script, { narrator: scenario, voices, rate: rateFor(baseRate, speed) }), [script, scenario, voices, baseRate, speed]);
  const voiceLabels = useMemo(() => {
    const out: Record<string, string> = {};
    for (const s of speakers) out[s.id] = voiceLabel(voices[s.id]);
    out[NARRATOR] = voiceLabel(voices[NARRATOR]);
    return out;
  }, [speakers, voices]);

  const canBuild = support === 'ready' || support === 'no-voice';
  useEffect(() => {
    if (!canBuild) return undefined;
    const s = new ScriptSession({
      turns: script,
      voices,
      narrator: scenario,
      rate: rateFor(live.current.baseRate, live.current.speed),
      onTurn: (index) => {
        setTurn(index);
        onTurn.current?.(index);
      },
      onProgress: setProgress,
      onState: (next) => {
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
      onError: (e) => {
        setError(e);
        if (e.code === 'unsupported') setSupport('unsupported');
        // Blocked for want of a tap (autoStart without a gesture): show the start gate again.
        if (e.code === 'not-allowed') setStarted(false);
      },
    });
    session.current = s;
    setState('idle');
    setProgress(0);
    setTurn(null);
    setBuilt((n) => n + 1);
    return () => {
      s.destroy();
      if (session.current === s) session.current = null;
    };
  }, [canBuild, script, scenario, voices, onTurn, onEnded]);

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

  return { mode, support, state, started, turn, progress, error, speed, estimatedSeconds, timeline, styles, voiceLabels, transcriptOpen, readingDone, actions };
}
