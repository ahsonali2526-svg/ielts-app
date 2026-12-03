/**
 * Before the recording: the scenario, what to expect, a sound check, and the mode choice (Exam or Practice), with
 * one big Start button. Says plainly when the device cannot play audio, and offers to resume saved answers.
 */
import { useMemo } from 'react';
import { ArrowRight, BookOpenText, Clock3, Headphones, Lock, MapPinned, Play, RotateCcw, SpellCheck, Users } from 'lucide-react';
import type { ListeningSet } from '@/content';
import { accentLabel, durationLabel, SpeakButton } from '@/engine/audio';
import { countQuestions, isTypedGroup, QUESTION_TYPE_META } from '@/engine/questions';
import { Mascot } from '@/graphics/art';
import { estimateScriptSeconds } from '@/lib/speech';
import { Button, Card, Feedback, RadioCard, RadioCardGroup, cx } from '@/ui';
import { listText, PART_META, plural, READING_SECONDS } from '../logic/catalogue';
import { clock } from '../logic/review';
import { firstRunPart, type PartScore, type SetMode } from '../logic/run';
import type { SetSession } from './useSetSession';
import { hasAudio, type VoiceStatus } from './useVoiceStatus';

const SOUND_CHECK = 'This is a sound check. If you can hear this clearly, you are ready to begin.';

export interface ReadyCardProps {
  set: ListeningSet;
  session: SetSession;
  voice: VoiceStatus;
  run: PartScore[] | null;
}

export function ReadyCard({ set, session, voice, run }: ReadyCardProps) {
  const audio = hasAudio(voice);
  const expect = useMemo(() => expectations(set), [set]);
  const resume = session.savedCount > 0;

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex items-center gap-4 border-b border-line/70 bg-linear-to-br from-skill-soft via-surface to-surface px-5 py-5 sm:gap-6 sm:px-7 sm:py-6">
        {/* Wrapped: the art's own display rule would beat a `hidden` class on the SVG itself. */}
        <span className="hidden shrink-0 sm:block">
          <Mascot mood="listen" size={104} animated />
        </span>
        <span className="shrink-0 sm:hidden">
          <Mascot mood="listen" size={64} />
        </span>
        <div className="min-w-0">
          <p className="text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-skill-ink">The situation</p>
          <p className="mt-1 text-pretty font-serif text-[1.0625rem] italic leading-relaxed text-ink sm:text-lg">{set.scenario}</p>
          {run && run.length > 0 ? <p className="mt-2 text-sm font-semibold text-muted">Full test so far: {run.map((s, i) => `Part ${firstRunPart(set.part, run.length) + i} ${s.correct}/${s.total}`).join(' · ')}</p> : null}
        </div>
      </div>

      <div className="grid gap-x-8 gap-y-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <section aria-labelledby="ready-expect">
          <h2 id="ready-expect" className="font-display text-lg font-extrabold tracking-tight text-ink">
            What to expect
          </h2>
          <ul className="mt-3 flex flex-col gap-3">
            {expect.map((row) => (
              <li key={row.text} className="flex items-start gap-3 text-[0.9375rem] leading-snug text-ink">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-skill-soft text-skill-ink">
                  <row.icon aria-hidden="true" className="size-[1.125rem]" />
                </span>
                <span className="pt-2">{row.text}</span>
              </li>
            ))}
          </ul>
          {audio ? (
            <div className="mt-5 flex items-center gap-3 rounded-2xl border border-line bg-surface-2 p-3 pr-4">
              <SpeakButton text={SOUND_CHECK} label="Play a sound check" variant="solid" />
              <p className="min-w-0 text-sm text-muted">
                <span className="font-semibold text-ink">Sound check.</span> Press play, then set your volume so the sentence is clear.
              </p>
            </div>
          ) : null}
        </section>

        <section aria-labelledby="ready-mode" className="flex flex-col gap-4">
          <h2 id="ready-mode" className="font-display text-lg font-extrabold tracking-tight text-ink">
            How would you like to listen?
          </h2>
          {voice === 'unsupported' || voice === 'no-voice' ? (
            <Feedback state="info" title={voice === 'unsupported' ? 'Reading mode on this browser' : 'No English voice on this device'}>
              {voice === 'unsupported'
                ? 'This browser cannot read the recording aloud, so you will read the transcript instead and answer as you go. Chrome, Edge and Safari can play it.'
                : 'You can still try to play it, or read the transcript instead and answer as you go. Adding an English voice in your system settings fixes this.'}
            </Feedback>
          ) : null}
          <RadioCardGroup<SetMode> label="Listening mode" value={session.mode} onChange={session.setMode} columns={1}>
            <RadioCard
              value="exam"
              icon={Lock}
              title="Exam"
              description={audio ? `Plays once with no pausing, like the real test. ${READING_SECONDS} seconds to read the questions first.` : 'Like the real test: no going back, and two minutes to check at the end.'}
            />
            <RadioCard value="practice" icon={Headphones} title="Practice" description="Pause, replay any turn and slow it down. Take all the time you need." />
          </RadioCardGroup>
          <p className="text-sm text-muted">Both modes end with your score, every explanation and the full transcript.</p>

          {resume ? (
            <div className="rounded-2xl border border-skill/30 bg-skill-soft p-4">
              <p className="font-display font-bold text-ink">Welcome back!</p>
              <p className="mt-0.5 text-sm text-muted">
                {plural(session.savedCount, 'answer')} saved{session.savedSeconds > 0 ? `, ${clock(session.savedSeconds)} in` : ''}. Carry on, or start this set again.
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => session.start(false)} className="sm:flex-1">
                  Carry on
                </Button>
                <Button variant="ghost" size="lg" icon={RotateCcw} onClick={() => session.start(true)}>
                  Start again
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="primary" size="lg" full icon={Play} onClick={() => session.start(true)} className={cx('mt-1')}>
              {session.mode === 'exam' ? 'Start the test' : 'Start listening'}
            </Button>
          )}
        </section>
      </div>
    </Card>
  );
}

interface Expectation {
  icon: typeof Clock3;
  text: string;
}

function expectations(set: ListeningSet): Expectation[] {
  const questions = countQuestions(set.groups);
  const types = [...new Set(set.groups.map((g) => QUESTION_TYPE_META[g.type].label.toLowerCase()))];
  const accents = [...new Set(set.speakers.map((s) => accentLabel(s.accent)))];
  const seconds = estimateScriptSeconds(set.script, { narrator: set.scenario });
  const rows: Expectation[] = [
    { icon: BookOpenText, text: `${plural(questions, 'question')}: ${listText(types)}.` },
    { icon: Users, text: `${plural(set.speakers.length, 'speaker')}, ${listText(accents)} ${accents.length === 1 ? 'accent' : 'accents'}. ${PART_META[set.part].about}` },
    { icon: Clock3, text: `${durationLabel(seconds)} of audio.` },
  ];
  if (set.groups.some((g) => g.map)) rows.push({ icon: MapPinned, text: 'There is a map. Follow the directions as you listen.' });
  if (set.groups.some((g) => isTypedGroup(g))) rows.push({ icon: SpellCheck, text: 'Spelling counts, so check every word you type.' });
  return rows;
}
