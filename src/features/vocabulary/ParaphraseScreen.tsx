import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ArrowDown, Play, Replace } from 'lucide-react';
import { loadParaphrase, manifest, useContent, type ParaphraseItem } from '@/content';
import { ExerciseRunner, fromParaphrase, recordSession } from '@/engine/exercises';
import { EmptyArt, SkillArt } from '@/graphics/art';
import { Badge, Button, Card, EmptyState, ErrorState, Page, PageHeader, SectionTitle, Skeleton, useDocumentTitle } from '@/ui';
import { countTechniques, TECHNIQUE_META } from './logic/paraphrase';
import { plural } from './parts';

const QUIZ_SIZE = 10;

/** `/vocabulary/paraphrase[?play=1]`: what paraphrasing is and its techniques, then 10-question rounds. */
export function ParaphraseScreen() {
  const [params, setParams] = useSearchParams();
  const packs = useContent(() => (manifest.paraphrase.length > 0 ? loadParaphrase() : Promise.resolve([])), []);
  const items = useMemo(() => (packs.data ?? []).flatMap((p) => p.items), [packs.data]);

  if (params.get('play') === '1' && items.length > 0) return <ParaphraseQuiz items={items} />;

  const start = () => setParams({ play: '1' });
  return (
    <Page skill="reading" title="Paraphrasing">
      <PageHeader
        back="/vocabulary"
        backLabel="Vocabulary"
        eyebrow="Word game"
        eyebrowIcon={Replace}
        title="Paraphrasing"
        subtitle="Reading answers hide behind new words, and Writing marks reward saying things your own way. Pick the rewrite that keeps the meaning."
        actions={items.length > 0 ? <Button size="lg" icon={Play} onClick={start}>Start a round</Button> : undefined}
        art={<SkillArt skill="reading" size={140} className="h-auto w-full max-w-[140px]" />}
      />
      {packs.loading ? (
        <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} variant="card" height={140} />)}</div>
      ) : packs.error ? (
        <ErrorState title="The sentences did not load" error={packs.error} back="/vocabulary" backLabel="Vocabulary" />
      ) : items.length === 0 ? (
        <EmptyState art={<EmptyArt kind="no-content" size={160} />} title="Paraphrasing practice is on its way" body="Nimbus is still writing the sentences. The confused words game is ready." action={<Button to="/vocabulary/confused">Confused words</Button>} />
      ) : (
        <Overview items={items} onStart={start} />
      )}
    </Page>
  );
}

function Overview({ items, onStart }: { items: ParaphraseItem[]; onStart: () => void }) {
  const techniques = useMemo(() => countTechniques(items.map((i) => i.technique)), [items]);
  const example = items[0];
  return (
    <>
      {example ? (
        <Card padding="none" className="p-5 sm:p-6">
          <p className="text-[0.8125rem] font-bold uppercase tracking-wider text-skill-ink">How it works</p>
          <p className="mt-3 font-serif text-[1.0625rem] leading-relaxed text-muted">{example.original}</p>
          <ArrowDown aria-hidden="true" className="my-2 size-5 text-skill" />
          <p className="font-serif text-[1.0625rem] font-semibold leading-relaxed text-ink">{example.paraphrase}</p>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted"><strong className="font-semibold text-ink">Technique:</strong> {example.technique}</p>
        </Card>
      ) : null}
      <section aria-labelledby="para-techniques" className="mt-8">
        <SectionTitle title={<span id="para-techniques">Ways to say it again</span>} subtitle={`${plural(items.length, 'sentence')} to practise. The technique is explained after every answer.`} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {techniques.map(({ family, count }) => (
            <li key={family} className="list-none">
              <Card padding="none" className="h-full p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-extrabold tracking-tight text-ink">{TECHNIQUE_META[family].label}</h3>
                  <Badge tone="skill" size="sm" className="tabular">{count}</Badge>
                </div>
                <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{TECHNIQUE_META[family].blurb}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>
      <div className="mt-8 flex justify-center">
        <Button variant="soft" size="lg" icon={Play} onClick={onStart}>Start a round of {Math.min(QUIZ_SIZE, items.length)}</Button>
      </div>
    </>
  );
}

function ParaphraseQuiz({ items }: { items: ParaphraseItem[] }) {
  const navigate = useNavigate();
  useDocumentTitle('Paraphrasing round');
  const exercises = useMemo(() => fromParaphrase(items, { count: QUIZ_SIZE }), [items]);
  return (
    <ExerciseRunner
      exercises={exercises}
      title="Paraphrasing"
      skill="reading"
      xpKind="vocabulary"
      xpMode="quiz"
      onFinish={(r) => recordSession(r, { kind: 'vocabulary', refId: 'paraphrase', title: 'Paraphrasing', mode: 'quiz' })}
      onExit={() => navigate('/vocabulary/paraphrase', { replace: true })}
    />
  );
}
