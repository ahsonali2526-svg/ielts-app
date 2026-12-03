import { useMemo, useState } from 'react';
import type { ListeningSet, ReadingSet } from '@/content';
import { TranscriptView } from '@/engine/audio';
import { ExamSplit, markSet, PassageView, QuestionSetView, type Answers, type SplitPane } from '@/engine/questions';
import { partOffsets } from '../logic/plan';
import { Card, Segmented } from '@/ui';

const noop = () => undefined;

/** Listening review: every part marked, with the transcript beside it and "Show in text" lighting the evidence. */
export function ListeningReview({ sets, answers }: { sets: readonly ListeningSet[]; answers: readonly Answers[] }) {
  const [part, setPart] = useState(0);
  const [quote, setQuote] = useState<string | null>(null);
  const offsets = useMemo(() => partOffsets(sets.map((s) => s.groups)), [sets]);
  const set = sets[part];
  const result = useMemo(() => (set ? markSet(set.groups, answers[part] ?? {}) : undefined), [set, answers, part]);
  if (!set) return null;

  return (
    <div className="flex flex-col gap-4">
      {sets.length > 1 ? (
        <Segmented className="self-start" label="Part" options={sets.map((_, i) => ({ value: String(i), label: `Part ${i + 1}` }))} value={String(part)} onChange={(v) => { setPart(Number(v)); setQuote(null); }} />
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
        <QuestionSetView key={set.id} groups={set.groups} answers={answers[part] ?? {}} onChange={noop} mode="review" result={result} offset={offsets[part] ?? 0} tips={false} onShowEvidence={(q) => setQuote(q)} />
        <Card padding="none" className="lg:sticky lg:top-6">
          <h3 className="border-b border-line px-5 py-3 font-display text-base font-extrabold text-ink">Transcript · {set.title}</h3>
          <div tabIndex={0} role="group" aria-label="Transcript" className="max-h-[70dvh] overflow-y-auto p-4">
            <TranscriptView scenario={set.scenario} speakers={set.speakers} script={set.script} highlightQuote={quote} />
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Reading review: the passage and the marked questions side by side. */
export function ReadingReview({ sets, answers, general }: { sets: readonly ReadingSet[]; answers: readonly Answers[]; general: boolean }) {
  const [passage, setPassage] = useState(0);
  const [quote, setQuote] = useState<string | null>(null);
  const [flash, setFlash] = useState(0);
  const [pane, setPane] = useState<SplitPane>('right');
  const offsets = useMemo(() => partOffsets(sets.map((s) => s.groups)), [sets]);
  const set = sets[passage];
  const result = useMemo(() => (set ? markSet(set.groups, answers[passage] ?? {}) : undefined), [set, answers, passage]);
  const labels = useMemo(() => set?.texts.flatMap((t) => t.paragraphs.flatMap((p) => (p.label ? [p.label] : []))) ?? [], [set]);
  if (!set) return null;
  const noun = general ? 'Section' : 'Passage';

  return (
    <div className="flex flex-col gap-4">
      {sets.length > 1 ? (
        <Segmented className="self-start" label={`${noun}s`} options={sets.map((_, i) => ({ value: String(i), label: `${noun} ${i + 1}` }))} value={String(passage)} onChange={(v) => { setPassage(Number(v)); setQuote(null); }} />
      ) : null}
      <ExamSplit
        key={set.id}
        left={<PassageView texts={set.texts} highlightQuote={quote} flashKey={flash} highlighting={false} />}
        right={
          <QuestionSetView
            groups={set.groups}
            answers={answers[passage] ?? {}}
            onChange={noop}
            mode="review"
            result={result}
            offset={offsets[passage] ?? 0}
            tips={false}
            paragraphLabels={labels}
            onShowEvidence={(q) => { setQuote(q); setFlash((k) => k + 1); setPane('left'); }}
          />
        }
        leftLabel={set.texts.length > 1 ? 'Texts' : 'Passage'}
        rightLabel="Questions"
        pane={pane}
        onPaneChange={setPane}
        height="calc(100dvh - 8rem)"
        stickyTop="calc(3.5rem + env(safe-area-inset-top))"
      />
    </div>
  );
}
