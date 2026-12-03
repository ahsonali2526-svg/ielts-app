import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Check, Keyboard, ListChecks, Play, RotateCcw, SpellCheck2, X } from 'lucide-react';
import { loadSpelling, manifest, useContent, type SpellingItem } from '@/content';
import { ExerciseRunner, fromSpelling, recordSession } from '@/engine/exercises';
import { EmptyArt, Mascot, XpGem } from '@/graphics/art';
import { primeTts } from '@/lib/speech';
import { useProgress, type Attempt } from '@/store';
import { Badge, Button, Card, EmptyState, ErrorState, Page, PageHeader, ProgressRing, Segmented, Skeleton, useDocumentTitle } from '@/ui';
import { missedSpellingIds, spellingMistakeKey, spellingRound } from './logic/spelling';
import { SpellingBee, type SpellResult } from './spelling/SpellingBee';
import { plural, useScrollTopOnMount } from './parts';

const ROUND = 10;
type Mode = 'type' | 'choose';

/** `/vocabulary/spelling[?mode=type|choose&play=1]`: the spelling bee, typed or multiple choice, in rounds of ten. */
export function SpellingScreen() {
  const [params, setParams] = useSearchParams();
  const packs = useContent(() => (manifest.spelling.length > 0 ? loadSpelling() : Promise.resolve([])), []);
  const items = useMemo(() => (packs.data ?? []).flatMap((p) => p.items), [packs.data]);
  const mistakes = useProgress((s) => s.mistakes);
  const missed = useMemo(() => missedSpellingIds(mistakes), [mistakes]);
  const mode: Mode = params.get('mode') === 'choose' ? 'choose' : 'type';
  const playing = params.get('play') === '1' && items.length > 0;

  const start = () => {
    primeTts();
    setParams({ mode, play: '1' });
  };

  if (playing) return <SpellingRound key={params.toString()} items={items} missed={missed} mode={mode} />;

  return (
    <Page skill="speaking" title="Spelling bee">
      <PageHeader
        back="/vocabulary"
        backLabel="Vocabulary"
        eyebrow="Word game"
        eyebrowIcon={SpellCheck2}
        title="Spelling bee"
        subtitle="Spelling counts in Listening and Writing answers. Hear a word, spell it, and see exactly where it went wrong."
        art={<Mascot mood="listen" size={140} className="h-auto w-full" />}
      />
      {packs.loading ? (
        <Skeleton variant="card" height={260} />
      ) : packs.error ? (
        <ErrorState title="The words did not load" error={packs.error} back="/vocabulary" backLabel="Vocabulary" />
      ) : items.length === 0 ? (
        <EmptyState art={<EmptyArt kind="no-content" size={160} />} title="The spelling words are on their way" body="Nimbus is still choosing them. Try confused words for now." action={<Button to="/vocabulary/confused">Confused words</Button>} />
      ) : (
        <Card padding="none" className="mx-auto max-w-2xl p-5 text-center sm:p-8">
          <Segmented<Mode>
            label="How to play"
            full
            options={[
              { value: 'type', label: 'Type it', icon: Keyboard },
              { value: 'choose', label: 'Choose it', icon: ListChecks },
            ]}
            value={mode}
            onChange={(m) => setParams({ mode: m }, { replace: true })}
          />
          <p className="mt-5 text-pretty text-[1.0625rem] leading-relaxed text-ink">
            {mode === 'type' ? 'Listen to the word and type it. The meaning is there as a clue if you cannot hear it.' : 'Pick the right spelling from the look-alikes, shown in a real sentence.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Badge tone="skill">{plural(items.length, 'word')}</Badge>
            <Badge tone="neutral">{ROUND} per round</Badge>
            {missed.size > 0 ? <Badge tone="warn" icon={RotateCcw}>{missed.size} to try again</Badge> : null}
          </div>
          <Button size="lg" icon={Play} className="mt-6 min-w-56" onClick={start}>Start a round</Button>
        </Card>
      )}
    </Page>
  );
}

function SpellingRound({ items, missed, mode }: { items: SpellingItem[]; missed: ReadonlySet<string>; mode: Mode }) {
  const navigate = useNavigate();
  useDocumentTitle('Spelling bee');
  const [seed] = useState(() => Date.now());
  const [round] = useState(() => spellingRound(items, missed, seed, ROUND));
  const [result, setResult] = useState<{ results: SpellResult[]; attempt: Attempt } | null>(null);
  const exit = () => navigate(`/vocabulary/spelling?mode=${mode}`, { replace: true });

  if (mode === 'choose') {
    return (
      <ExerciseRunner
        exercises={fromSpelling(round, { count: round.length, seed })}
        title="Spelling bee"
        skill="speaking"
        xpKind="vocabulary"
        xpMode="spelling"
        onFinish={(r) => recordSession(r, { kind: 'vocabulary', refId: 'spelling', title: 'Spelling bee', mode: 'spelling' })}
        onExit={exit}
      />
    );
  }

  if (result) return <SpellingSummary results={result.results} attempt={result.attempt} onAgain={() => navigate(`/vocabulary/spelling?mode=type&play=1&r=${seed}`, { replace: true })} onDone={exit} />;

  const finish = (results: SpellResult[], seconds: number) => {
    const progress = useProgress.getState();
    const correct = results.filter((r) => r.ok).length;
    const attempt = progress.recordAttempt({ kind: 'vocabulary', refId: 'spelling', title: 'Spelling bee', mode: 'spelling', seconds, correct, total: results.length });
    const wrong = results.filter((r) => !r.ok);
    if (wrong.length > 0) {
      progress.addMistakes(
        wrong.map((r) => ({
          key: spellingMistakeKey(r.item.id),
          kind: 'vocabulary' as const,
          refId: 'spelling',
          title: 'Spelling bee',
          tag: 'spelling',
          prompt: r.item.definition,
          given: r.given,
          expected: r.item.word,
          explanation: r.item.tip ?? `The right spelling is “${r.item.word}”.`,
        })),
      );
    }
    for (const r of results) if (r.ok && missed.has(r.item.id)) progress.resolveMistake(spellingMistakeKey(r.item.id));
    setResult({ results, attempt });
  };

  return <SpellingBee items={round} onFinish={finish} onExit={exit} />;
}

function SpellingSummary({ results, attempt, onAgain, onDone }: { results: SpellResult[]; attempt: Attempt; onAgain: () => void; onDone: () => void }) {
  useScrollTopOnMount();
  const correct = results.filter((r) => r.ok).length;
  const pct = results.length > 0 ? correct / results.length : 0;
  return (
    <Page skill="speaking" width="narrow" title="Spelling bee: score">
      <Card padding="none" className="relative mt-2 overflow-hidden p-6 text-center sm:p-8">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-skill-soft to-transparent" />
        <div className="relative flex flex-col items-center">
          <Mascot mood={pct === 1 ? 'cheer' : pct >= 0.7 ? 'proud' : 'happy'} size={128} animated />
          <h1 className="mt-2 font-display text-[1.75rem] font-extrabold tracking-tight text-ink">{pct === 1 ? 'A perfect round!' : pct >= 0.7 ? 'Great spelling!' : 'Good practice!'}</h1>
          <div className="mt-4 flex items-center gap-5">
            <ProgressRing value={pct * 100} size={96} thickness={10} label="Score" tone={pct >= 0.8 ? 'good' : 'skill'}>
              <span className="font-display text-xl font-extrabold text-ink tabular">{correct}/{results.length}</span>
            </ProgressRing>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 font-display text-lg font-extrabold text-ink ring-1 ring-line">
              <XpGem size={22} /> +{attempt.xp} XP
            </span>
          </div>
          <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Button size="lg" icon={RotateCcw} onClick={onAgain}>Another round</Button>
            <Button size="lg" variant="outline" onClick={onDone}>Done</Button>
          </div>
        </div>
      </Card>
      <ul className="mt-6 grid gap-2">
        {results.map((r) => (
          <li key={r.item.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
            <span className={r.ok ? 'grid size-7 place-items-center rounded-full bg-good-soft text-good-ink' : 'grid size-7 place-items-center rounded-full bg-bad-soft text-bad-ink'}>
              {r.ok ? <Check aria-label="Right" className="size-4" /> : <X aria-label="Wrong" className="size-4" />}
            </span>
            <span className="min-w-0 flex-1 font-display text-[1.0625rem] font-bold text-ink">{r.item.word}</span>
            {r.ok ? null : <span className="truncate text-[0.9375rem] text-bad-ink line-through">{r.given}</span>}
          </li>
        ))}
      </ul>
      {results.some((r) => !r.ok) ? <p className="mt-4 text-center text-[0.9375rem] text-muted">Missed words come back first in your next round.</p> : null}
    </Page>
  );
}
