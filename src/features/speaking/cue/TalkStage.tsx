/**
 * The Part 2 long turn: choose to record or practise aloud, then talk for up to two minutes against the turn ring.
 * The card and the learner's notes stay in view, as they do in the test. The recorder stops by itself at the limit.
 */
import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Play } from 'lucide-react';
import { Button, Card, Segmented } from '@/ui';
import type { CueCard } from '@/content';
import { CueCardSheet } from '../components/CueCardSheet';
import { LiveTurn } from '../components/LiveTurn';
import { useAnswerRecorder, type AnswerMode, type AnswerResult } from '../hooks/useAnswerRecorder';
import { useWakeLock } from '../hooks/useWakeLock';
import { ANSWER_LIMITS } from '../logic/interview';

export function TalkStage({ card, notes, onDone }: { card: CueCard; notes: string; onDone: (r: AnswerResult) => void }) {
  const [mode, setMode] = useState<AnswerMode>('record');
  const [started, setStarted] = useState(false);
  const rec = useAnswerRecorder({ mode });
  const doneRef = useRef(false);
  useWakeLock(started);

  const finish = async () => {
    if (doneRef.current) return;
    doneRef.current = true;
    const result = await rec.finish();
    onDone(result);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => () => rec.cancel(), [rec.cancel]);

  const start = () => {
    doneRef.current = false;
    setStarted(true);
    void rec.begin(ANSWER_LIMITS.longTurn, () => void finishRef.current());
  };

  const noteLines = notes.split(/\n+/).map((l) => l.trim()).filter(Boolean);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
      <Card className="flex min-h-80 flex-col items-center justify-center gap-5 py-8 text-center">
        {started ? (
          <LiveTurn rec={rec} minSeconds={ANSWER_LIMITS.longTurnMin} maxSeconds={ANSWER_LIMITS.longTurn} onFinish={() => void finish()} />
        ) : (
          <>
            <span aria-hidden="true" className="grid size-20 place-items-center rounded-full bg-linear-to-br from-skill-from to-skill-to text-white shadow-raised">
              <Mic className="size-9" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">Your two minutes</h2>
              <p className="mx-auto mt-1 max-w-md text-[0.9375rem] text-muted">Aim for at least one minute. Keep going until the ring is full or you have covered every point.</p>
            </div>
            <Segmented<AnswerMode>
              label="How to practise"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'record', label: 'Record me', icon: Mic },
                { value: 'practise', label: 'Practise aloud', icon: MicOff },
              ]}
            />
            <Button variant="primary" size="lg" icon={Play} onClick={start}>
              Start talking
            </Button>
            <p className="text-sm text-muted">{mode === 'record' ? 'Your browser will ask to use the microphone. Nothing leaves this device.' : 'No microphone needed: the clock times you.'}</p>
          </>
        )}
      </Card>
      <aside className="flex flex-col gap-4">
        <CueCardSheet compact title={card.title} bullets={card.bullets} category={card.category} />
        <Card padding="sm" className="px-5 py-4">
          <p className="font-display text-sm font-extrabold text-ink">Your notes</p>
          {noteLines.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {noteLines.map((l, i) => (
                <li key={`${l}-${i}`} className="rounded-full bg-skill-soft px-3 py-1 text-sm font-medium text-skill-ink">
                  {l}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted">No notes this time. Follow the bullet points in order.</p>
          )}
        </Card>
      </aside>
    </div>
  );
}
