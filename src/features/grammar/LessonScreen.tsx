import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { BookOpenText, Clock, ListChecks, Play, Trophy } from 'lucide-react';
import { loadGrammar, manifest, useContent, type GrammarLesson } from '@/content';
import { ExerciseRunner, mistakesFrom, recordSession, type RunnerResult } from '@/engine/exercises';
import { SkillArt } from '@/graphics/art';
import { useProfile, useProgress } from '@/store';
import { Badge, Button, Card, ErrorState, Page, PageHeader, Skeleton, cx, useDocumentTitle } from '@/ui';
import { categoryLabel, lessonKey, levelLabel, nextLessonAfter, practiseMinutes, readingMinutes, sectionId } from './logic';
import { LEVEL_ICONS } from './meta';
import { LessonSection, TestTips, TypicalMistakes, WhyItMatters } from './lesson/LessonBody';
import { LessonResult } from './lesson/LessonResult';

type Phase = 'read' | 'practise' | 'result';
interface Outcome {
  correct: number;
  total: number;
  logged: number;
  /** The best score before this round (0..1), so "New best" means beating it, not tying it. */
  prevBest: number | null;
}

/** `/grammar/:id`: read the lesson, practise its exercises, see the result and move on. */
export function LessonScreen() {
  const { id = '' } = useParams();
  // Keyed by id: "Next lesson" reuses this route element, and a fresh view starts at the top, in reading mode,
  // without a frame of the previous lesson's result.
  return <LessonView key={id} id={id} />;
}

function LessonView({ id }: { id: string }) {
  const entry = manifest.grammar.find((g) => g.id === id);
  const [attempt, setAttempt] = useState(0);
  const { data, loading, error } = useContent(() => (entry ? loadGrammar(id) : Promise.reject(new Error('missing'))), [id, attempt]);
  const [phase, setPhase] = useState<Phase>('read');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [run, setRun] = useState(0);

  if (!entry)
    return (
      <Page skill="grammar" title="Lesson not found">
        <PageHeader back="/grammar" backLabel="Grammar" title="Lesson not found" />
        <ErrorState title="We could not find that lesson" message="It may have moved. All the lessons are on the grammar page." back="/grammar" backLabel="All lessons" />
      </Page>
    );

  if (loading)
    return (
      <Page skill="grammar" title={entry.title}>
        <LessonSkeleton />
      </Page>
    );
  if (error || !data)
    return (
      <Page skill="grammar" title={entry.title}>
        <PageHeader back="/grammar" backLabel="Grammar" title={entry.title} />
        <ErrorState error={error} message="This lesson did not load. Check your connection to the app and try again." onRetry={() => setAttempt((n) => n + 1)} back="/grammar" backLabel="All lessons" />
      </Page>
    );

  if (phase === 'practise')
    return (
      <PracticeRun
        key={run}
        lesson={data}
        onRecorded={setOutcome}
        onExit={() => setPhase('read')}
        onDone={() => {
          setPhase('result');
          scrollTop();
        }}
      />
    );

  const startPractice = () => {
    useProgress.getState().markDone(lessonKey(data.id));
    setRun((n) => n + 1);
    setPhase('practise');
  };

  if (phase === 'result' && outcome)
    return (
      <Page skill="grammar" title={`${data.title}: result`}>
        <PageHeader back="/grammar" backLabel="Grammar" eyebrow="Practice complete" title={data.title} />
        <ResultBlock
          lesson={data}
          outcome={outcome}
          onReview={() => {
            setPhase('read');
            scrollTop();
          }}
          onAgain={startPractice}
        />
      </Page>
    );

  return <LessonReader lesson={data} onPractise={startPractice} />;
}

function scrollTop() {
  try {
    window.scrollTo({ top: 0 });
  } catch {
    /* jsdom and old browsers */
  }
}

function PracticeRun({ lesson, onRecorded, onExit, onDone }: { lesson: GrammarLesson; onRecorded: (o: Outcome) => void; onExit: () => void; onDone: () => void }) {
  const finish = useCallback(
    (r: RunnerResult) => {
      const ctx = { kind: 'grammar' as const, refId: lesson.id, title: lesson.title };
      const prevBest = useProgress.getState().best[lessonKey(lesson.id)]?.pct ?? null;
      recordSession(r, ctx);
      onRecorded({ correct: r.correct, total: r.total, logged: mistakesFrom(r, ctx).length, prevBest });
    },
    [lesson, onRecorded],
  );
  useDocumentTitle(`Practise: ${lesson.title}`);
  return <ExerciseRunner exercises={lesson.exercises} title={lesson.title} skill="grammar" onFinish={finish} onExit={onExit} onDone={onDone} />;
}

function ResultBlock({ lesson, outcome, onReview, onAgain }: { lesson: GrammarLesson; outcome: Outcome; onReview: () => void; onAgain: () => void }) {
  const best = useProgress((s) => s.best);
  const next = useMemo(() => nextLessonAfter(manifest.grammar, lesson.id, best), [lesson.id, best]);
  return (
    <LessonResult
      title={lesson.title}
      correct={outcome.correct}
      total={outcome.total}
      bestPct={best[lessonKey(lesson.id)]?.pct ?? null}
      prevBestPct={outcome.prevBest}
      logged={outcome.logged}
      next={next}
      onReview={onReview}
      onAgain={onAgain}
    />
  );
}

function LessonReader({ lesson, onPractise }: { lesson: GrammarLesson; onPractise: () => void }) {
  const module = useProfile((s) => s.profile.module);
  const best = useProgress((s) => s.best[lessonKey(lesson.id)]);
  const minutes = useMemo(() => readingMinutes(lesson), [lesson]);
  const n = lesson.exercises.length;
  const LevelIcon = LEVEL_ICONS[lesson.level];
  const endRef = useMarkReadAtEnd(lesson.id);
  const bestPct = best ? Math.round(best.pct * 100) : null;

  const contents = [
    ...lesson.sections.map((s, i) => ({ id: sectionId(i), label: s.heading })),
    { id: 'lesson-mistakes', label: 'Typical mistakes' },
    { id: 'lesson-tips', label: 'Use it in the test' },
  ];

  return (
    <Page skill="grammar" title={lesson.title}>
      <PageHeader
        back="/grammar"
        backLabel="Grammar"
        eyebrow={`${levelLabel(lesson.level)} · ${categoryLabel(lesson.category)}`}
        eyebrowIcon={LevelIcon}
        title={lesson.title}
        subtitle={lesson.summary}
        art={<SkillArt skill="grammar" size={140} className="h-auto w-full max-w-[140px]" />}
      />
      <div className="-mt-2 mb-6 flex flex-wrap gap-2 sm:mb-8">
        <Badge icon={BookOpenText}>{minutes} min read</Badge>
        <Badge icon={ListChecks}>{n} questions</Badge>
        {bestPct !== null ? (
          <Badge tone="gold" icon={Trophy}>
            Best {bestPct}%
          </Badge>
        ) : (
          <Badge tone="skill">New</Badge>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-10">
        <article className="min-w-0 space-y-10">
          <WhyItMatters text={lesson.whyItMatters} />
          {lesson.sections.map((s, i) => (
            <LessonSection key={i} section={s} index={i} />
          ))}
          <TypicalMistakes mistakes={lesson.mistakes} id="lesson-mistakes" />
          <div id="lesson-tips" className="scroll-mt-24">
            <TestTips tips={lesson.ieltsUse} module={module} />
          </div>
          <Card tone="soft" className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left" ref={endRef}>
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-extrabold text-ink">Ready to try it?</p>
              <p className="text-[0.9375rem] text-muted">
                {n} quick questions, about {practiseMinutes(n)} minutes. Wrong answers come back once so you can fix them.
              </p>
            </div>
            <Button variant="skill" size="lg" icon={Play} onClick={onPractise} className="w-full sm:w-auto">
              Practise ({n} questions)
            </Button>
          </Card>
          {/* Phones: the one obvious action floats above the tab bar while you read. */}
          <div className="sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-30 lg:hidden">
            <Button variant="skill" size="lg" full icon={Play} onClick={onPractise} className="shadow-raised">
              Practise ({n} questions)
            </Button>
          </div>
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-6 space-y-4">
            <Card className="space-y-4">
              <div>
                <p className="font-display text-lg font-extrabold text-ink">Practise</p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                  <Clock aria-hidden="true" className="size-4" />
                  {n} questions · about {practiseMinutes(n)} min
                </p>
              </div>
              <Button variant="skill" size="lg" full icon={Play} onClick={onPractise}>
                Start practice
              </Button>
              {bestPct !== null ? <p className="text-center text-sm font-semibold text-muted">Your best: {bestPct}%</p> : null}
            </Card>
            <nav aria-label="In this lesson" className="px-1">
              <p className="mb-2 text-xs font-bold tracking-wide text-muted uppercase">In this lesson</p>
              <ol className="space-y-0.5 border-l-2 border-line">
                {contents.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => scrollToId(c.id)}
                      className="-ml-0.5 block w-full border-l-2 border-transparent py-1.5 pl-3 text-left text-sm leading-snug text-muted transition-colors hover:border-skill hover:text-ink"
                    >
                      {c.label}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </aside>
      </div>
    </Page>
  );
}

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  try {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch {
    el.scrollIntoView();
  }
}

/** Marks the lesson as read (ARCHITECTURE section 8) once the learner reaches the end of it. */
function useMarkReadAtEnd(id: string) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let obs: IntersectionObserver | null = null;
    try {
      obs = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          useProgress.getState().markDone(lessonKey(id));
          obs?.disconnect();
        }
      });
      obs.observe(el);
    } catch {
      /* the end-of-lesson button still marks it */
    }
    return () => obs?.disconnect();
  }, [id]);
  return ref;
}

function LessonSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the lesson">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1 space-y-3">
          <Skeleton width="30%" height={14} />
          <Skeleton width="70%" height={36} />
          <Skeleton variant="text" lines={2} />
        </div>
        <Skeleton variant="circle" width={120} height={120} className="hidden sm:block" />
      </div>
      <div className={cx('mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]')}>
        <div className="space-y-6">
          <Skeleton variant="card" height={120} />
          <Skeleton variant="text" lines={5} />
          <Skeleton variant="card" height={72} />
          <Skeleton variant="card" height={72} />
        </div>
        <Skeleton variant="card" height={180} className="hidden lg:block" />
      </div>
    </div>
  );
}
