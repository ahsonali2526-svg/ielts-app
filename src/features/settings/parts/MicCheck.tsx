/**
 * Microphone check: opens the microphone for a few seconds, shows a live level meter, then says in plain words
 * whether we heard the learner. Nothing is recorded or kept. Every failure (no API, blocked in a frame,
 * permission denied) becomes a friendly message from `@/lib/speech`.
 */
import { useEffect, useRef, useState } from 'react';
import { CircleCheck, Mic, MicOff, Square, TriangleAlert } from 'lucide-react';
import { createRecorder, getSpeechSupport, type Recorder } from '@/lib/speech';
import { Button, cx } from '@/ui';
import { litBars, MIC_CHECK_SECONDS, MIC_VERDICT_TEXT, micVerdict, type MicVerdict } from '../logic/mic';
import { ControlNote } from './SettingsCard';

type Phase = { kind: 'idle' } | { kind: 'asking' } | { kind: 'live' } | { kind: 'done'; verdict: MicVerdict } | { kind: 'error'; message: string };

const BARS = 18;

export function MicCheck() {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [level, setLevel] = useState(0);
  const [left, setLeft] = useState(MIC_CHECK_SECONDS);
  const peak = useRef(0);
  const recorder = useRef<Recorder | null>(null);
  const abort = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [problem] = useState(() => {
    try {
      return getSpeechSupport().recorderProblem;
    } catch {
      return null;
    }
  });

  const finish = (verdict: MicVerdict | null) => {
    if (timer.current !== null) clearInterval(timer.current);
    timer.current = null;
    try {
      recorder.current?.cancel();
    } catch {
      /* already closed */
    }
    recorder.current = null;
    setLevel(0);
    if (verdict) setPhase({ kind: 'done', verdict });
  };

  // Close the microphone (or a pending permission prompt) when the learner leaves the screen.
  useEffect(
    () => () => {
      abort.current?.abort();
      if (timer.current !== null) clearInterval(timer.current);
      try {
        recorder.current?.cancel();
      } catch {
        /* already closed */
      }
    },
    [],
  );

  const start = async () => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    peak.current = 0;
    setLeft(MIC_CHECK_SECONDS);
    setPhase({ kind: 'asking' });
    const result = await createRecorder({
      maxSeconds: MIC_CHECK_SECONDS + 2,
      signal: controller.signal,
      onLevel: (value) => {
        if (value > peak.current) peak.current = value;
        setLevel(value);
      },
    });
    if (controller.signal.aborted) return;
    if (!result.ok) {
      if (result.error.code !== 'cancelled') setPhase({ kind: 'error', message: result.error.message });
      else setPhase({ kind: 'idle' });
      return;
    }
    recorder.current = result.recorder;
    setPhase({ kind: 'live' });
    const began = Date.now();
    timer.current = setInterval(() => {
      const remaining = Math.max(0, MIC_CHECK_SECONDS - Math.floor((Date.now() - began) / 1000));
      setLeft(remaining);
      if (remaining <= 0) finish(micVerdict(peak.current));
    }, 250);
  };

  const live = phase.kind === 'live';
  const lit = litBars(level, BARS);

  if (problem && phase.kind === 'idle') {
    return (
      <ControlNote icon={<MicOff />} tone="warn">
        {problem.message}
      </ControlNote>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {live ? (
          <Button variant="outline" icon={Square} onClick={() => finish(micVerdict(peak.current))}>
            Stop check
          </Button>
        ) : (
          <Button variant="soft" icon={Mic} loading={phase.kind === 'asking'} onClick={() => void start()}>
            {phase.kind === 'done' || phase.kind === 'error' ? 'Check again' : 'Check my microphone'}
          </Button>
        )}
        {live ? (
          <>
            {/* Announced once; the ticking seconds are visual only, so screen readers are not interrupted each second. */}
            <span role="status" className="sr-only">
              Listening for {MIC_CHECK_SECONDS} seconds. Say something.
            </span>
            <span aria-hidden="true" className="text-sm font-semibold text-muted tabular-nums">
              Say something. {left} s
            </span>
          </>
        ) : null}
      </div>

      {/* The meter is always drawn while live; colour climbs from calm to strong. */}
      {live ? (
        <div
          className="mt-3 flex h-10 items-end gap-1 rounded-2xl border border-line bg-surface px-3 py-2"
          role="meter"
          aria-label="Microphone level"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(level * 100)}
        >
          {Array.from({ length: BARS }, (_, i) => {
            const on = i < lit;
            const height = 30 + Math.round((70 * (i + 1)) / BARS);
            return (
              <span
                key={i}
                aria-hidden="true"
                className={cx(
                  'flex-1 rounded-full transition-[background-color,opacity] duration-75',
                  on ? (i < BARS * 0.6 ? 'bg-good' : i < BARS * 0.85 ? 'bg-warn' : 'bg-bad') : 'bg-surface-3',
                )}
                style={{ height: `${height}%` }}
              />
            );
          })}
        </div>
      ) : null}

      {phase.kind === 'asking' ? <ControlNote icon={<Mic />}>Allow the microphone when your browser asks.</ControlNote> : null}
      {phase.kind === 'done' ? (
        <div role="status" className="animate-pop">
          <ControlNote icon={phase.verdict === 'good' ? <CircleCheck /> : <TriangleAlert />} tone={phase.verdict === 'good' ? 'good' : 'warn'}>
            <strong className="font-semibold">{MIC_VERDICT_TEXT[phase.verdict].title}.</strong> {MIC_VERDICT_TEXT[phase.verdict].body}
          </ControlNote>
        </div>
      ) : null}
      {phase.kind === 'error' ? (
        <div role="alert">
          <ControlNote icon={<MicOff />} tone="bad">
            {phase.message}
          </ControlNote>
        </div>
      ) : null}
      {phase.kind === 'idle' ? <ControlNote>Nothing is recorded or saved. We only listen for a few seconds.</ControlNote> : null}
    </div>
  );
}
