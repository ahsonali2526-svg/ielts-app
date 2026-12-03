/**
 * Dev gallery for the exercise engine (route /dev/exercises): run a real grammar lesson or a vocabulary quiz
 * generated from a real deck, and see every exercise kind in every state. URL parameters make each view
 * linkable: ?run=grammar&lesson=<id>, ?run=vocab&deck=<id>&hearts=3, ?run=confused | spelling | paraphrase | mistakes.
 */
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BookOpenCheck, Heart, Moon, Play, Sparkles as SparkleIcon, Sun } from 'lucide-react';
import { loadAllDecks, loadDeck, loadGrammar, manifest, useContent, type VocabItem } from '@/content';
import { Badge, Button, Card, ErrorState, Page, PageHeader, SectionTitle, Select, Skeleton, SkillScope, Switch } from '@/ui';
import { Mascot, SkillArt } from '@/graphics/art';
import { ExerciseRunner } from '../ExerciseRunner';
import { fromVocab } from '../generators';
import type { RunnerResult } from '../types';
import { MoreQuizzes, PACK_QUIZZES, usePackQuizzes, type PackQuiz } from './MoreQuizzes';
import { ResultPanel, SummaryPreview } from './Previews';
import { GalleryNote, StatesGallery } from './StatesGallery';

type Theme = 'light' | 'dark';

function systemTheme(): Theme {
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** Light/dark switch for the gallery; gives the app its own theme back on the way out. */
function useGalleryTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    const set = document.documentElement.dataset.theme;
    return set === 'dark' || set === 'light' ? set : systemTheme();
  });
  useEffect(() => {
    const html = document.documentElement;
    const before = html.dataset.theme;
    return () => {
      if (before === undefined) delete html.dataset.theme;
      else html.dataset.theme = before;
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return [theme, setTheme];
}

const DEFAULT_LESSON = 'present-simple-and-continuous';
const DEFAULT_DECK = 'topic-environment';

export function ExercisesDemo() {
  const [params, setParams] = useSearchParams();
  const [theme, setTheme] = useGalleryTheme();
  const [lastResult, setLastResult] = useState<RunnerResult | null>(null);
  const lessonId = params.get('lesson') ?? (manifest.grammar.some((g) => g.id === DEFAULT_LESSON) ? DEFAULT_LESSON : (manifest.grammar[0]?.id ?? ''));
  const deckId = params.get('deck') ?? (manifest.vocabDecks.some((d) => d.id === DEFAULT_DECK) ? DEFAULT_DECK : (manifest.vocabDecks[0]?.id ?? ''));
  const hearts = Number(params.get('hearts') ?? 0) || 0;
  const run = params.get('run');

  const lesson = useContent(() => (lessonId ? loadGrammar(lessonId) : Promise.reject(new Error('No grammar lessons yet'))), [lessonId]);
  const deck = useContent(() => (deckId ? loadDeck(deckId) : Promise.reject(new Error('No vocabulary decks yet'))), [deckId]);
  const decks = useContent(() => loadAllDecks(), []);
  const pool = useMemo<VocabItem[]>(() => (decks.data ?? []).flatMap((d) => d.items), [decks.data]);
  const quiz = useMemo(() => (deck.data ? fromVocab(deck.data.items, { count: 10, seed: `${deck.data.id}|demo`, pool, deckId: deck.data.id }) : []), [deck.data, pool]);
  const packQuizzes = usePackQuizzes();

  const setParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) next.delete(k);
      else next.set(k, v);
    }
    setParams(next);
  };
  const exit = () => setParam({ run: null });
  const finish = (r: RunnerResult) => setLastResult(r);

  if (run === 'grammar' && lesson.data) {
    return (
      <ExerciseRunner exercises={lesson.data.exercises} title={lesson.data.title} skill="grammar" lives={hearts || undefined} xpKind="grammar" onFinish={finish} onExit={exit} />
    );
  }
  if (run === 'vocab' && deck.data && quiz.length > 0) {
    return (
      <ExerciseRunner exercises={quiz} title={`${deck.data.title} quiz`} skill="vocabulary" lives={hearts || undefined} xpKind="vocabulary" xpMode="quiz" onFinish={finish} onExit={exit} />
    );
  }

  const pack = run && run in PACK_QUIZZES ? (run as PackQuiz) : null;
  const packList = pack && packQuizzes ? packQuizzes[pack] : [];
  if (pack && packList.length > 0) {
    const meta = PACK_QUIZZES[pack];
    return <ExerciseRunner exercises={packList} title={meta.title} skill={meta.skill} lives={hearts || undefined} xpKind={pack === 'mistakes' ? 'grammar' : 'vocabulary'} xpMode="quiz" onFinish={finish} onExit={exit} />;
  }

  const words = manifest.vocabDecks.reduce((sum, d) => sum + d.count, 0);
  return (
    <Page width="default" title="Exercise engine">
      <PageHeader
        eyebrow="Dev gallery"
        title="Exercise engine"
        subtitle="The bite-sized practice loop behind Grammar, Vocabulary quizzes and Games. Run a real lesson, or see every exercise type in every state."
        actions={
          <Button variant="outline" icon={theme === 'dark' ? Sun : Moon} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </Button>
        }
        art={
          <span className="block w-20 sm:w-28 [&>svg]:h-auto [&>svg]:w-full">
            <Mascot mood="cheer" size={112} animated />
          </span>
        }
      />

      <div className="mt-6 flex flex-wrap gap-2">
        <Badge tone="brand" icon={BookOpenCheck}>{`${manifest.counts.grammarExercises ?? 0} grammar exercises`}</Badge>
        <Badge tone="info" icon={SparkleIcon}>{`${words.toLocaleString('en-GB')} words to quiz on`}</Badge>
        <Badge tone="neutral">{`${manifest.grammar.length} lessons · ${manifest.vocabDecks.length} decks`}</Badge>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 md:gap-6">
        <SkillScope skill="grammar">
          <Card padding="lg" className="flex h-full flex-col gap-4">
            <div className="flex items-start gap-4">
              <SkillArt skill="grammar" size={72} />
              <div className="min-w-0">
                <p className="text-sm font-bold text-skill-ink">Grammar lesson</p>
                <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">{lesson.data?.title ?? 'Loading…'}</h2>
                <p className="mt-1 line-clamp-2 text-[0.9375rem] text-muted">{lesson.data?.summary}</p>
              </div>
            </div>
            <Select
              label="Lesson"
              value={lessonId}
              onValueChange={(v) => setParam({ lesson: v })}
              options={manifest.grammar.map((g) => ({ value: g.id, label: g.title }))}
            />
            <Button variant="skill" size="lg" icon={Play} full className="mt-auto" disabled={!lesson.data} onClick={() => setParam({ run: 'grammar' })}>
              Start the lesson
            </Button>
          </Card>
        </SkillScope>

        <SkillScope skill="vocabulary">
          <Card padding="lg" className="flex h-full flex-col gap-4">
            <div className="flex items-start gap-4">
              <SkillArt skill="vocabulary" size={72} />
              <div className="min-w-0">
                <p className="text-sm font-bold text-skill-ink">Vocabulary quiz</p>
                <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">{deck.data?.title ?? 'Loading…'}</h2>
                <p className="mt-1 text-[0.9375rem] text-muted">Ten questions generated from {deck.data ? `${deck.data.items.length} words` : 'the deck'}: meanings, gaps, synonyms and a match set.</p>
              </div>
            </div>
            <Select
              label="Deck"
              value={deckId}
              onValueChange={(v) => setParam({ deck: v })}
              options={manifest.vocabDecks.map((d) => ({ value: d.id, label: `${d.title} (${d.count})` }))}
            />
            <Button variant="skill" size="lg" icon={Play} full className="mt-auto" disabled={quiz.length === 0} onClick={() => setParam({ run: 'vocab' })}>
              Start the quiz
            </Button>
          </Card>
        </SkillScope>
      </div>

      <div className="mt-4 flex items-center gap-3 rounded-3xl border border-line bg-surface-2 px-5 py-4">
        <Heart aria-hidden="true" className="size-5 shrink-0 fill-current text-bad" />
        <Switch className="flex-1" checked={hearts > 0} onChange={(on) => setParam({ hearts: on ? '3' : null })} label="Play with three hearts" description="Running out offers a refill, so practice is never blocked." />
      </div>

      {lastResult ? <ResultPanel result={lastResult} /> : null}

      <section className="mt-12 flex flex-col gap-4">
        <SectionTitle title="Quick quizzes from the packs" subtitle="The other generators, on the real confusable-word, spelling, paraphrase and common-mistake packs." />
        <MoreQuizzes
          ready={packQuizzes ? { confused: packQuizzes.confused.length, spelling: packQuizzes.spelling.length, paraphrase: packQuizzes.paraphrase.length, mistakes: packQuizzes.mistakes.length } : null}
          onStart={(id) => setParam({ run: id })}
        />
      </section>

      <section className="mt-12 flex flex-col gap-4">
        <SectionTitle title="Every exercise, every state" subtitle="Static views from the lesson and deck above. They lock and reveal the answer once checked." />
        <GalleryNote>
          Keys in the runner: 1 to 5 pick an option, arrows move, Enter checks and continues, Backspace removes the last tile, Alt and an arrow moves a placed tile.
        </GalleryNote>
        {lesson.loading ? <Skeleton variant="card" /> : lesson.error || !lesson.data ? <ErrorState error={lesson.error} compact /> : <StatesGallery lesson={lesson.data} deck={deck.data} />}
      </section>

      <section className="mt-12 flex flex-col gap-4">
        <SectionTitle title="Summary screen" subtitle="What the learner sees at the end: score, XP preview, time, streak and every mistake explained." />
        {lesson.data ? <SummaryPreview lesson={lesson.data} /> : <Skeleton variant="card" />}
      </section>
    </Page>
  );
}
