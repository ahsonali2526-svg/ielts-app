import { useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { CircleCheck, Clock, Hash } from 'lucide-react';
import { loadArticle, manifest, useContent } from '@/content';
import { haptic } from '@/lib/sound';
import { useProgress } from '@/store';
import { Badge, Button, Card, ErrorState, Page, PageHeader, ProgressRing, Prose, Skeleton } from '@/ui';
import { guideKey, neighbours, practiseTarget, readingSeconds, shelfDef, shelfIdFor, tableOfContents } from './logic';
import { FactsNote, ShelfArt } from './parts';
import { recordGuideOnce } from './record';
import { Contents, EndCard, KeyPoints, PractiseButton, PrevNext, TextSizeControl, useActiveHeading, useTextSize } from './article/parts';
import { ReadingProgressBar, useReadingProgress } from './article/ReadingProgress';

/** `/guide/article/:id`: a comfortable reading layout with progress, key points, contents and "Mark as read". */
export function ArticleScreen() {
  const { id = '' } = useParams();
  const entry = manifest.articles.find((a) => a.id === id);
  const [attempt, setAttempt] = useState(0);
  const { data, loading, error } = useContent(() => (entry ? loadArticle(entry.id) : Promise.reject(new Error('missing'))), [entry?.id, attempt]);

  if (!entry) {
    return (
      <Page skill="guide" title="Article not found" width="narrow">
        <PageHeader back="/guide" backLabel="Guide" title="We could not find that article" />
        <ErrorState
          title="This article has floated away"
          message="It may have been renamed or moved. The guide has plenty more to read."
          back="/guide"
          backLabel="Browse the guide"
        />
      </Page>
    );
  }

  const shelf = shelfDef(shelfIdFor(entry.section));
  return (
    <Page skill={shelf.skill} title={entry.title}>
      {loading ? (
        <ArticleSkeleton />
      ) : error || !data ? (
        <>
          <PageHeader back="/guide" backLabel="Guide" eyebrow={shelf.label} title={entry.title} />
          <ErrorState error={error} onRetry={() => setAttempt((n) => n + 1)} back="/guide" backLabel="Browse the guide" />
        </>
      ) : (
        <ArticleBody key={entry.id} id={entry.id} title={data.title || entry.title} summary={data.summary} minutes={data.minutes} body={data.body} keyPoints={data.keyPoints} />
      )}
    </Page>
  );
}

interface ArticleBodyProps {
  id: string;
  title: string;
  summary: string;
  minutes: number;
  body: string;
  keyPoints: readonly string[];
}

function ArticleBody({ id, title, summary, minutes, body, keyPoints }: ArticleBodyProps) {
  const entry = manifest.articles.find((a) => a.id === id);
  const near = useMemo(() => neighbours(manifest.articles, id), [id]);
  const shelf = near?.shelf ?? shelfDef(shelfIdFor(entry?.section ?? ''));
  const practise = entry ? practiseTarget(entry, manifest) : null;
  const toc = useMemo(() => tableOfContents(body), [body]);
  const active = useActiveHeading(useMemo(() => toc.map((t) => t.id), [toc]));
  const readAt = useProgress((s) => s.done[guideKey(id)]);
  const [justRead, setJustRead] = useState(false);
  const [size, setSize] = useTextSize();
  const startedAt = useRef(Date.now());
  const articleRef = useRef<HTMLDivElement>(null);
  const { progress, pct } = useReadingProgress(articleRef);
  const minutesLeft = Math.max(0, Math.ceil(minutes * (1 - pct / 100)));

  const markRead = () => {
    if (recordGuideOnce(id, title, readingSeconds(Date.now() - startedAt.current, minutes))) {
      setJustRead(true);
      haptic('success');
    }
  };

  return (
    <>
      <ReadingProgressBar progress={progress} />
      <PageHeader
        back="/guide"
        backLabel="Guide"
        eyebrow={near ? `${shelf.label} · ${near.index + 1} of ${near.total}` : shelf.label}
        title={title}
        subtitle={summary}
        art={<ShelfArt shelf={shelf.id} className="w-full" />}
      />

      <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-y border-line py-3">
        <Badge tone="skill" icon={Clock}>{minutes} min read</Badge>
        {readAt !== undefined ? <Badge tone="good" icon={CircleCheck}>Read</Badge> : null}
        {toc.length > 0 ? (
          <span className="inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-muted">
            <Hash aria-hidden="true" className="size-3.5" />
            {toc.length} sections
          </span>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-[0.8125rem] font-semibold text-muted max-sm:sr-only">Text size</span>
          <TextSizeControl value={size} onChange={setSize} />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16.5rem] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">
          <div ref={articleRef} className="max-w-[44rem]">
            <KeyPoints points={keyPoints} />
            <Prose md={body} size={size} className="mt-8 [&_h2]:scroll-mt-24" />
          </div>
          <div className="mt-10 max-w-[44rem] space-y-6">
            <EndCard readAt={readAt} celebrate={justRead} next={near?.next} practise={practise} onMarkRead={markRead} />
            <PrevNext prev={near?.prev} next={near?.next} shelfLabel={shelf.label} />
            <FactsNote />
          </div>
        </div>

        <aside className="hidden lg:block" aria-label="Reading progress">
          <div className="sticky top-8 space-y-6">
            <Card padding="sm" className="space-y-4">
              <div className="flex items-center gap-3">
                <ProgressRing value={readAt !== undefined ? 100 : pct} size={56} thickness={6} tone={readAt !== undefined ? 'good' : 'skill'} label="Reading progress">
                  <span className="tabular font-display text-xs font-extrabold text-ink">{readAt !== undefined ? '100' : pct}%</span>
                </ProgressRing>
                <div className="min-w-0 text-sm">
                  <p className="font-display font-bold text-ink">{readAt !== undefined ? 'Read' : pct >= 98 ? 'All done' : `${minutesLeft} min left`}</p>
                  <p className="text-muted">{readAt !== undefined ? 'Ticked off your guide' : `${minutes} min article`}</p>
                </div>
              </div>
              {readAt === undefined ? (
                <Button variant="soft" icon={CircleCheck} full onClick={markRead}>
                  Mark as read
                </Button>
              ) : null}
              {practise ? <PractiseButton target={practise} full variant="soft" /> : null}
            </Card>
            <Contents toc={toc} active={active} />
          </div>
        </aside>
      </div>
    </>
  );
}

function ArticleSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the article">
      <Skeleton className="mb-4 h-8 w-24 rounded-full" />
      <div className="flex items-start gap-6">
        <div className="flex-1 space-y-3">
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="h-10 w-4/5" />
          <Skeleton variant="text" lines={2} className="max-w-xl" />
        </div>
        <Skeleton className="size-20 shrink-0 rounded-full sm:size-36" />
      </div>
      <Skeleton className="mt-8 h-12 w-full rounded-2xl" />
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_16.5rem]">
        <div className="max-w-[44rem] space-y-6">
          <Skeleton className="h-44 w-full rounded-3xl" />
          <Skeleton variant="text" lines={5} />
          <Skeleton variant="text" lines={4} />
        </div>
        <Skeleton className="hidden h-48 rounded-3xl lg:block" />
      </div>
    </div>
  );
}
