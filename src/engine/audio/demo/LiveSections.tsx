/**
 * The gallery's working sections, on real content from the bank: a listening set in the player with its
 * transcript, pronunciation buttons on a vocabulary deck, a Part 2 cue card with the prep minute and the recorder,
 * and the speech report on a model answer.
 */
import { useMemo, useRef, useState } from 'react';
import { BookOpenText, Quote } from 'lucide-react';
import { EmptyState, ErrorState, FilterChips, Segmented, Skeleton, SkillScope, cx } from '@/ui';
import { EmptyArt } from '@/graphics/art';
import { loadCueCard, loadDeck, loadListening, manifest, useContent, type ListeningSet } from '@/content';
import { ScriptPlayer, type ScriptPlayerHandle } from '../ScriptPlayer';
import { TranscriptView } from '../TranscriptView';
import { SpeakButton } from '../SpeakButton';
import { VoiceRecorder, type VoiceRecording } from '../VoiceRecorder';
import { SpeechReport } from '../SpeechReport';
import { PrepTimer } from '../PrepTimer';
import { SpeakingTurnTimer } from '../SpeakingTurnTimer';
import type { PlayerMode } from '../player/useScriptPlayer';
import { accentLabel } from '../logic/speakers';
import { LEARNER_ANSWER, SAMPLE_ACTIVITY } from './fixtures';

/** Sets with different shapes: a two-person call, a guide on her own, a three-way discussion, a lecture. */
const PICKS = ['ls-t01-p1', 'ls-t01-p2', 'ls-t01-p3', 'ls-t02-p4'];

export function useDemoSets() {
  return useMemo(() => {
    const chosen = PICKS.map((id) => manifest.listening.find((s) => s.id === id)).filter((s) => s !== undefined);
    return chosen.length > 0 ? chosen : manifest.listening.slice(0, 4);
  }, []);
}

/* ------------------------------------------------------------------ listening */

export function ListeningSection() {
  const sets = useDemoSets();
  const [id, setId] = useState(sets[0]?.id ?? '');
  const [mode, setMode] = useState<PlayerMode>('practice');
  const { data, loading, error } = useContent(() => loadListening(id), [id]);

  if (sets.length === 0) return <EmptyState art={<EmptyArt kind="no-content" size={160} />} title="No listening sets yet" body="Run npm run content:index once the bank has recordings." />;
  return (
    <SkillScope skill="listening" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterChips<string>
          label="Listening set"
          options={sets.map((s) => ({ value: s.id, label: `Part ${s.part} · ${s.title}` }))}
          value={id}
          onChange={setId}
          size="sm"
        />
        <Segmented<PlayerMode> label="Mode" options={[{ value: 'practice', label: 'Practice' }, { value: 'exam', label: 'Exam' }]} value={mode} onChange={setMode} size="sm" />
      </div>
      {loading ? <Skeleton variant="card" height={420} /> : error || !data ? <ErrorState error={error} compact /> : <PlayerWithTranscript key={`${id}-${mode}`} set={data} mode={mode} />}
    </SkillScope>
  );
}

function PlayerWithTranscript({ set, mode }: { set: ListeningSet; mode: PlayerMode }) {
  const player = useRef<ScriptPlayerHandle>(null);
  const [turn, setTurn] = useState<number | null>(null);
  const [quote, setQuote] = useState<{ n: number; text: string; prompt: string; answer: string } | null>(null);
  const evidence = useMemo(
    () => set.groups.flatMap((g) => g.items.filter((it) => it.evidence).map((it) => ({ n: it.n, text: it.evidence ?? '', prompt: it.prompt ?? g.instructions, answer: it.answer[0] ?? '' }))),
    [set],
  );
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] lg:items-start">
      <div className="flex min-w-0 flex-col gap-4">
        <ScriptPlayer ref={player} title={set.title} scenario={set.scenario} speakers={set.speakers} script={set.script} mode={mode} onTurn={setTurn} />
        <div className="rounded-3xl border border-line bg-surface p-4 sm:p-5">
          <p className="mb-2.5 flex items-center gap-2 font-display text-[0.9375rem] font-bold text-ink">
            <Quote aria-hidden="true" className="size-4 text-skill" /> Show the evidence for a question
          </p>
          <div className="flex flex-wrap gap-1.5">
            {evidence.map((e) => (
              <button
                key={e.n}
                type="button"
                aria-pressed={quote?.n === e.n}
                onClick={() => setQuote(quote?.n === e.n ? null : e)}
                className={cx(
                  'tabular h-9 min-w-10 rounded-full px-3 text-sm font-bold transition-colors',
                  quote?.n === e.n ? 'bg-skill text-white' : 'bg-surface-2 text-ink hover:bg-skill-soft',
                )}
              >
                {e.n}
              </button>
            ))}
          </div>
          {quote ? (
            <p className="mt-3 text-sm text-muted">
              <span className="font-semibold text-ink">Q{quote.n}.</span> {quote.prompt} <span className="font-semibold text-good-ink">Answer: {quote.answer}</span>
            </p>
          ) : null}
        </div>
      </div>
      <div tabIndex={0} role="group" aria-label="Scrollable transcript" className="max-h-[40rem] min-w-0 overflow-y-auto overscroll-contain rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5">
        <p className="mb-3 flex items-center gap-2 font-display text-[0.9375rem] font-bold text-ink">
          <BookOpenText aria-hidden="true" className="size-4 text-skill" /> Transcript
        </p>
        <TranscriptView
          scenario={set.scenario}
          speakers={set.speakers}
          script={set.script}
          activeTurn={turn}
          highlightQuote={quote?.text}
          onPlayFrom={mode === 'practice' ? (i) => player.current?.playFrom(i) : undefined}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ pronunciation */

export function PronunciationSection() {
  const deckId = manifest.vocabDecks[0]?.id ?? '';
  const { data, loading, error } = useContent(() => loadDeck(deckId), [deckId]);
  if (!deckId) return <EmptyState compact title="No vocabulary decks yet" />;
  if (loading) return <Skeleton variant="card" height={260} />;
  if (error || !data) return <ErrorState error={error} compact />;
  const items = data.items.slice(0, 6);
  return (
    <SkillScope skill="vocabulary" className="grid gap-3 md:grid-cols-2">
      {items.map((item, i) => (
        <div key={item.id} className="flex items-start gap-3.5 rounded-3xl border border-line bg-surface p-4 shadow-card">
          <SpeakButton text={item.term} size={i === 0 ? 'lg' : 'md'} variant={i === 0 ? 'solid' : 'soft'} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-lg font-extrabold text-ink">{item.term}</span>
              {item.ipa ? <span className="text-sm text-muted">{item.ipa}</span> : null}
              <span className="text-xs font-semibold text-faint">{item.pos}</span>
            </p>
            <p className="mt-1 flex items-start gap-1.5 text-sm text-muted">
              <span className="min-w-0 flex-1 italic">{item.example}</span>
              <SpeakButton text={item.example} size="sm" variant="ghost" label="Listen to the example" />
            </p>
            {i === 0 ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted">
                {(['british', 'american', 'australian'] as const).map((accent) => (
                  <span key={accent} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 py-0.5 pr-2.5 pl-0.5">
                    <SpeakButton text={item.term} accent={accent} size="sm" variant="ghost" label={`Listen in ${accent === 'american' || accent === 'australian' ? 'an' : 'a'} ${accentLabel(accent)} accent`} />
                    {accentLabel(accent)}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ))}
    </SkillScope>
  );
}

/* ------------------------------------------------------------------ speaking */

export function SpeakingSection() {
  const cardId = manifest.cueCards[0]?.id ?? '';
  const { data: card, loading, error } = useContent(() => loadCueCard(cardId), [cardId]);
  const [take, setTake] = useState<VoiceRecording | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  if (!cardId) return <EmptyState compact title="No cue cards yet" />;
  if (loading) return <Skeleton variant="card" height={360} />;
  if (error || !card) return <ErrorState error={error} compact />;
  return (
    <SkillScope skill="speaking" className="flex flex-col gap-5">
      <PrepTimer seconds={60} autoStart={false} defaultNotes="" onDone={setNotes}>
        <div className="rounded-2xl bg-skill-soft p-4">
          <p className="font-display text-base font-extrabold text-ink">{card.title}</p>
          <p className="mt-1 text-sm font-semibold text-muted">You should say:</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-ink marker:text-skill">
            {card.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
      </PrepTimer>
      {notes !== null ? <p className="text-sm text-muted">Prep finished with {notes.trim() ? notes.trim().split(/\s+/).length : 0} words of notes.</p> : null}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <VoiceRecorder maxSeconds={120} minSeconds={60} autoTranscribe prompt={card.title} onRecorded={setTake} />
        <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-line bg-surface p-6 shadow-card">
          <p className="font-display text-base font-bold text-ink">Turn timer on its own</p>
          <SpeakingTurnTimer minSeconds={60} maxSeconds={120} />
        </div>
      </div>
      {take ? <SpeechReport transcript={take.transcript} seconds={take.seconds} target={2} activity={take.activity} title="Report on your take" /> : null}
    </SkillScope>
  );
}

/* ------------------------------------------------------------------ report */

export function ReportSection() {
  const [view, setView] = useState<'learner' | 'model' | 'time'>('learner');
  const cardId = manifest.cueCards[0]?.id ?? '';
  const { data: card } = useContent(() => loadCueCard(cardId), [cardId]);
  const model = card?.sample.replace(/\n+/g, ' ') ?? '';
  const modelSeconds = Math.round((model.split(/\s+/).length / 140) * 60);
  return (
    <SkillScope skill="speaking" className="flex flex-col gap-4">
      <Segmented
        label="Example"
        size="sm"
        options={[
          { value: 'learner', label: 'Learner answer' },
          { value: 'model', label: 'Model answer', disabled: !model },
          { value: 'time', label: 'Time only' },
        ]}
        value={view}
        onChange={setView}
        className="self-start"
      />
      {view === 'learner' ? <SpeechReport transcript={LEARNER_ANSWER} seconds={78} target={2} activity={SAMPLE_ACTIVITY} /> : null}
      {view === 'model' && model ? <SpeechReport transcript={model} seconds={modelSeconds} target={2} title="Band 8 model answer" /> : null}
      {view === 'time' ? <SpeechReport seconds={94} target={2} activity={SAMPLE_ACTIVITY} /> : null}
    </SkillScope>
  );
}
