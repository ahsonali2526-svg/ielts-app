import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ArrowLeftRight, Lightbulb, Play, SearchX } from 'lucide-react';
import { loadConfused, manifest, useContent, type ConfusedPair } from '@/content';
import { SpeakButton } from '@/engine/audio';
import { ExerciseRunner, fromConfused, recordSession } from '@/engine/exercises';
import { EmptyArt, Mascot } from '@/graphics/art';
import { Button, Card, EmptyState, ErrorState, Page, PageHeader, SearchInput, Skeleton, useDocumentTitle } from '@/ui';
import { normaliseQuery } from './logic/search';
import { plural } from './parts';

const QUIZ_SIZE = 10;

/** `/vocabulary/confused[?quiz=1 | ?pair=id]`: browse the pairs, then a quiz on all of them or on one pair. */
export function ConfusedScreen() {
  const [params, setParams] = useSearchParams();
  const packs = useContent(() => (manifest.confused.length > 0 ? loadConfused() : Promise.resolve([])), []);
  const pairs = useMemo(() => (packs.data ?? []).flatMap((p) => p.items), [packs.data]);
  const pairId = params.get('pair');
  const quiz = params.get('quiz') === '1' || pairId !== null;

  if (quiz && pairs.length > 0) {
    const chosen = pairId ? pairs.filter((p) => p.id === pairId) : pairs;
    return <ConfusedQuiz pairs={chosen.length > 0 ? chosen : pairs} single={pairId !== null && chosen.length > 0} />;
  }

  return (
    <Page skill="games" title="Confused words">
      <PageHeader
        back="/vocabulary"
        backLabel="Vocabulary"
        eyebrow="Word game"
        eyebrowIcon={ArrowLeftRight}
        title="Confused words"
        subtitle={pairs.length > 0 ? `${plural(pairs.length, 'pair')} of look-alike words, each with a memory trick. Read a few, then test yourself.` : 'Look-alike words with a memory trick for each.'}
        actions={pairs.length > 0 ? <Button size="lg" icon={Play} onClick={() => setParams({ quiz: '1' })}>Start a quiz</Button> : undefined}
        art={<Mascot mood="think" size={140} className="h-auto w-full" />}
      />
      {packs.loading ? (
        <div className="grid gap-4 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="card" height={260} />)}</div>
      ) : packs.error ? (
        <ErrorState title="The pairs did not load" error={packs.error} back="/vocabulary" backLabel="Vocabulary" />
      ) : pairs.length === 0 ? (
        <EmptyState art={<EmptyArt kind="no-content" size={160} />} title="The pairs are on their way" body="Nimbus is still writing them. Try the spelling bee in the meantime." action={<Button to="/vocabulary/spelling">Spelling bee</Button>} />
      ) : (
        <PairBrowser pairs={pairs} onPractise={(id) => setParams({ pair: id })} />
      )}
    </Page>
  );
}

function PairBrowser({ pairs, onPractise }: { pairs: ConfusedPair[]; onPractise: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const q = normaliseQuery(query);
  const list = q ? pairs.filter((p) => normaliseQuery(`${p.a.word} ${p.b.word}`).includes(q)) : pairs;
  return (
    <>
      <SearchInput label="Find a pair" placeholder="Find a word, such as “affect”" value={query} onChange={setQuery} onSearch={setQuery} debounce={100} />
      {list.length === 0 ? (
        <EmptyState className="mt-6" compact art={<EmptyArt kind="no-results" size={140} />} title="No pair has that word" body="Try the start of the word." action={<Button variant="soft" icon={SearchX} onClick={() => setQuery('')}>Show every pair</Button>} />
      ) : (
        <ul className="mt-5 grid gap-4 md:grid-cols-2">
          {list.map((pair) => <PairCard key={pair.id} pair={pair} onPractise={() => onPractise(pair.id)} />)}
        </ul>
      )}
    </>
  );
}

function PairCard({ pair, onPractise }: { pair: ConfusedPair; onPractise: () => void }) {
  return (
    <li className="list-none">
      <Card padding="none" className="flex h-full flex-col p-5">
        <div className="grid items-start gap-3 min-[560px]:grid-cols-[1fr_auto_1fr] md:grid-cols-1 xl:grid-cols-[1fr_auto_1fr]">
          <Side word={pair.a} />
          <span aria-hidden="true" className="grid size-8 rotate-90 place-items-center rounded-full bg-skill-soft text-skill-ink min-[560px]:mt-1.5 min-[560px]:rotate-0 md:rotate-90 xl:rotate-0"><ArrowLeftRight className="size-4" /></span>
          <Side word={pair.b} />
        </div>
        <p className="mt-4 flex gap-2.5 rounded-2xl border border-warn/30 bg-warn-soft p-3.5 text-[0.9375rem] leading-relaxed text-ink">
          <Lightbulb aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warn-ink" />
          <span>{pair.tip}</span>
        </p>
        <div className="mt-auto pt-4">
          <Button variant="soft" size="sm" icon={Play} onClick={onPractise}>Practise this pair</Button>
        </div>
      </Card>
    </li>
  );
}

function Side({ word }: { word: ConfusedPair['a'] }) {
  const [pos, ...rest] = word.meaning.split(':');
  const meaning = rest.length > 0 ? rest.join(':').trim() : word.meaning;
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        <h3 className="truncate font-display text-xl font-extrabold tracking-tight text-ink">{word.word}</h3>
        <SpeakButton text={word.word} size="sm" variant="ghost" />
      </div>
      {rest.length > 0 ? <p className="text-[0.8125rem] italic text-muted">{pos}</p> : null}
      <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink">{meaning}</p>
      <p className="mt-2 font-serif text-[0.9375rem] italic leading-relaxed text-muted">“{word.example}”</p>
    </div>
  );
}

function ConfusedQuiz({ pairs, single }: { pairs: ConfusedPair[]; single: boolean }) {
  const navigate = useNavigate();
  const first = pairs[0];
  const title = single && first ? `${first.a.word} or ${first.b.word}?` : 'Confused words';
  useDocumentTitle(`Quiz: ${title}`);
  const exercises = useMemo(() => fromConfused(pairs, { count: single ? 4 : QUIZ_SIZE }), [pairs, single]);
  return (
    <ExerciseRunner
      exercises={exercises}
      title={title}
      skill="games"
      xpKind="vocabulary"
      xpMode="quiz"
      onFinish={(r) => recordSession(r, { kind: 'vocabulary', refId: 'confused', title: `Confused words: ${title}`, mode: 'quiz' })}
      onExit={() => navigate('/vocabulary/confused', { replace: true })}
    />
  );
}
