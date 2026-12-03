/**
 * Every state of the player, the recorder and the speak button, drawn from fixed models (no engine, no mic), so the
 * fallbacks can be reviewed in any browser, headless ones included.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { SkillScope, cx } from '@/ui';
import { ScriptPlayerView } from '../ScriptPlayer';
import { VoiceRecorderView } from '../VoiceRecorder';
import { SpeakButtonView } from '../SpeakButton';
import { playerModel, progressAt, recorderModel, silentWavUrl, type ScriptData } from './fixtures';

function Frame({ label, note, children, className }: { label: string; note?: string; children: ReactNode; className?: string }) {
  return (
    <figure className={cx('flex min-w-0 flex-col gap-2.5', className)}>
      <figcaption className="flex items-baseline gap-2 px-1">
        <span className="shrink-0 font-display text-sm font-bold text-ink">{label}</span>
        {note ? <span className="min-w-0 truncate text-xs text-muted">{note}</span> : null}
      </figcaption>
      {children}
    </figure>
  );
}

export function PlayerStates({ data }: { data: ScriptData }) {
  const mid = progressAt(data, 3, 0.4);
  const m = (patch: Parameters<typeof playerModel>[1]) => playerModel(data, patch);
  const shared = { scenario: data.scenario, speakers: data.speakers, script: data.script };
  const failure = { code: 'no-audio' as const, message: 'No voice is available on this device right now. You can still follow the transcript.' };
  return (
    <SkillScope skill="listening" className="grid gap-6 lg:grid-cols-2">
      <Frame label="No speech engine" note="Firefox on some Linux builds, locked-down WebViews">
        <ScriptPlayerView {...shared} model={m({ support: 'unsupported' })} />
      </Frame>
      <Frame label="No English voice" note="headless Chromium, some Linux and Android">
        <ScriptPlayerView {...shared} model={m({ support: 'no-voice' })} />
      </Frame>
      <Frame label="Exam: start gate">
        <ScriptPlayerView {...shared} model={m({ mode: 'exam' })} />
      </Frame>
      <Frame label="Exam: playing" note="no pause, no seek">
        <ScriptPlayerView {...shared} model={m({ mode: 'exam', started: true, state: 'playing', turn: 3, progress: mid })} />
      </Frame>
      <Frame label="Exam: interrupted by an error">
        <ScriptPlayerView {...shared} model={m({ mode: 'exam', started: true, state: 'paused', turn: 3, progress: mid, error: failure })} />
      </Frame>
      <Frame label="Exam: finished">
        <ScriptPlayerView {...shared} model={m({ mode: 'exam', started: true, state: 'ended', progress: 1 })} />
      </Frame>
      <Frame label="Practice: playing" note="speaker timeline, 1.2x">
        <ScriptPlayerView {...shared} model={m({ started: true, state: 'playing', turn: 3, progress: mid, speed: '1.2' })} />
      </Frame>
      <Frame label="Practice: an engine error">
        <ScriptPlayerView {...shared} model={m({ started: true, state: 'paused', turn: 3, progress: mid, error: failure })} />
      </Frame>
      <Frame label="Transcript instead" note="after choosing the fallback in exam mode" className="lg:col-span-2">
        <ScriptPlayerView {...shared} model={m({ mode: 'exam', support: 'unsupported', transcriptOpen: true })} />
      </Frame>
    </SkillScope>
  );
}

export function RecorderStates({ prompt }: { prompt: string }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const made = silentWavUrl();
    setUrl(made);
    return () => {
      try {
        if (made) URL.revokeObjectURL(made);
      } catch {
        /* nothing to free */
      }
    };
  }, []);
  const take = useMemo(
    () => ({ url, seconds: 94.2, blob: null, transcript: 'I would like to talk about my maths teacher, Mrs Patel, who made algebra feel like a puzzle game...', activity: null }),
    [url],
  );
  const err = (issue: 'permission-denied' | 'no-microphone' | 'blocked-by-policy' | 'unsupported', message: string, embedded = false) =>
    recorderModel({ kind: 'error', issue, message, embedded }, { recordable: issue !== 'unsupported' && issue !== 'blocked-by-policy' });
  return (
    <SkillScope skill="speaking" className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      <Frame label="Idle">
        <VoiceRecorderView model={recorderModel({ kind: 'idle' })} minSeconds={60} prompt={prompt} />
      </Frame>
      <Frame label="Asking for permission">
        <VoiceRecorderView model={recorderModel({ kind: 'requesting' })} minSeconds={60} />
      </Frame>
      <Frame label="Recording" note="level ring, live transcript">
        <VoiceRecorderView
          model={recorderModel({ kind: 'recording' }, { seconds: 72.4, live: { final: 'I would like to talk about my maths teacher, Mrs Patel,', interim: 'who made algebra feel' } })}
          minSeconds={60}
          level={0.55}
        />
      </Frame>
      <Frame label="Take to review">
        <VoiceRecorderView model={recorderModel({ kind: 'recorded', take })} />
      </Frame>
      <Frame label="Kept">
        <VoiceRecorderView model={recorderModel({ kind: 'kept', take: { ...take, transcript: '' } })} />
      </Frame>
      <Frame label="Practising without recording">
        <VoiceRecorderView model={recorderModel({ kind: 'practice', running: true }, { practiceSeconds: 41 })} minSeconds={60} />
      </Frame>
      <Frame label="Permission denied">
        <VoiceRecorderView model={err('permission-denied', 'Microphone access is off. Allow it in your browser settings for this site, then try again.')} />
      </Frame>
      <Frame label="No microphone">
        <VoiceRecorderView model={err('no-microphone', 'No microphone was found. Plug one in or check your device settings, then try again.')} />
      </Frame>
      <Frame label="Blocked in an embedded page">
        <VoiceRecorderView model={err('blocked-by-policy', 'The page this app is embedded in does not allow the microphone. Open the app in its own tab to record.', true)} />
      </Frame>
      <Frame label="Recording unsupported">
        <VoiceRecorderView model={err('unsupported', 'This browser cannot record audio. You can still practise out loud and time yourself.')} />
      </Frame>
    </SkillScope>
  );
}

export function SpeakButtonStates() {
  const states = [
    { label: 'Ready', note: 'sm, md, lg and solid', speaking: false, supported: true },
    { label: 'Speaking', note: 'pulses; press again to stop', speaking: true, supported: true },
    { label: 'Failed', note: 'the reason is in the tooltip', speaking: false, supported: true, problem: 'No voice is available on this device right now.' },
    { label: 'Unsupported', note: 'inert, with an explanation', speaking: false, supported: false },
  ];
  return (
    <SkillScope skill="vocabulary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {states.map((s) => (
        <div key={s.label} className="flex flex-col items-center gap-3 rounded-3xl border border-line bg-surface px-4 py-5 shadow-card">
          <div className="flex items-center gap-2.5">
            {(['sm', 'md', 'lg'] as const).map((size) => (
              <SpeakButtonView key={size} size={size} label={`Listen (${s.label})`} speaking={s.speaking} supported={s.supported} problem={s.problem} />
            ))}
            <SpeakButtonView size="md" variant="solid" label={`Listen (${s.label})`} speaking={s.speaking} supported={s.supported} problem={s.problem} />
          </div>
          <span className="text-center">
            <span className="block font-display text-sm font-bold text-ink">{s.label}</span>
            <span className="block text-xs text-muted">{s.note}</span>
          </span>
        </div>
      ))}
    </SkillScope>
  );
}
