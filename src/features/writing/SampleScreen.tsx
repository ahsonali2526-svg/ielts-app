/**
 * /writing/samples/:id: one question answered at three levels. Switch levels, read the annotations in the text,
 * the examiner comments per criterion and the takeaways. Reaching the highest level marks the set as studied.
 */
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { ArrowLeft, ArrowRight, Layers } from 'lucide-react';
import { loadBandSample, manifest, useContent } from '@/content';
import { EmptyArt, TopicArt } from '@/graphics/art';
import { PromptCard } from '@/engine/writing';
import { useProgress } from '@/store';
import { BandBadge, Button, Card, EmptyState, ErrorState, Page, PageHeader, Skeleton, TabPanel, Tabs } from '@/ui';
import { hubRoute, sampleRoute } from './labels';
import { nextAfter } from './hub';
import { levelFromParam, levelName } from './samples';
import { AnnotatedAnswer } from './samples/AnnotatedAnswer';
import { ExaminerComments, Takeaways } from './samples/SampleParts';

const BACK = '/writing/samples';
const BACK_LABEL = 'All band samples';

function SampleSkeleton({ title }: { title: string }) {
  return (
    <Page skill="writing" width="wide" title={title}>
      <PageHeader back={BACK} backLabel={BACK_LABEL} eyebrow="Band samples" eyebrowIcon={Layers} title={title} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-7" aria-busy="true">
        <Skeleton variant="card" />
        <div className="space-y-4">
          <Skeleton height={56} className="rounded-full" />
          <Skeleton height={420} />
        </div>
      </div>
    </Page>
  );
}

export function SampleScreen() {
  const { id = '' } = useParams();
  const entry = manifest.bandSamples.find((e) => e.id === id);
  const [retry, setRetry] = useState(0);
  const { data, loading, error } = useContent(() => loadBandSample(id), [id, retry]);
  const [params, setParams] = useSearchParams();
  const count = data?.samples.length ?? 0;
  const level = levelFromParam(params.get('level'), count);
  const top = count > 0 && level === count - 1;

  useEffect(() => {
    if (!top || !data) return;
    try {
      useProgress.getState().markDone(`writing/${data.id}`);
    } catch {
      /* storage can be blocked */
    }
  }, [top, data]);

  if (!entry) {
    return (
      <Page skill="writing" title="Sample not found">
        <PageHeader back={BACK} backLabel={BACK_LABEL} eyebrow="Band samples" eyebrowIcon={Layers} title="Sample not found" />
        <EmptyState
          art={<EmptyArt kind="no-results" size={180} />}
          title="We could not find that sample"
          body="It may have moved, or the link is not quite right. Every set is on the band samples page."
          action={<Button variant="skill" to={BACK} icon={Layers}>All band samples</Button>}
        />
      </Page>
    );
  }
  if (loading) return <SampleSkeleton title={entry.title} />;
  if (error || !data) {
    return (
      <Page skill="writing" title={entry.title}>
        <PageHeader back={BACK} backLabel={BACK_LABEL} eyebrow="Band samples" eyebrowIcon={Layers} title={entry.title} />
        <ErrorState message="This sample did not load. Please try again." error={error} onRetry={() => setRetry((n) => n + 1)} back={BACK} backLabel={BACK_LABEL} />
      </Page>
    );
  }

  const setLevel = (i: number) => setParams((prev) => {
    const p = new URLSearchParams(prev);
    p.set('level', String(i));
    return p;
  }, { replace: true });
  const sample = data.samples[level];
  const nextLevel = data.samples[level + 1];
  const nextSet = nextAfter(manifest.bandSamples, data.id);
  const kindLabel = data.task === 'letter' ? 'Letter' : 'Essay';
  const tabs = data.samples.map((s, i) => ({
    value: String(i),
    label: (
      <span className="flex items-center gap-1.5">
        <span className="tabular">Band {s.band}</span>
        <span className="font-semibold opacity-70 max-sm:hidden">· {levelName(i, count)}</span>
      </span>
    ),
  }));

  return (
    <Page skill="writing" width="wide" title={`${data.title} · Band samples`}>
      <PageHeader
        back={BACK}
        backLabel={BACK_LABEL}
        eyebrow={`Band samples · ${kindLabel}`}
        eyebrowIcon={Layers}
        title={data.title}
        subtitle={`The same ${kindLabel.toLowerCase()} at band ${data.samples.map((s) => s.band).join(', ')}. Tap the highlights to see what the examiner noticed.`}
        art={<span className="block max-sm:hidden"><TopicArt topic={data.topic} size={120} /></span>}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-7">
        <aside aria-label="The question" className="min-w-0 space-y-4 lg:sticky lg:top-6">
          <PromptCard task={data.task} prompt={data.prompt} />
          <Card tone="soft" padding="none" className="flex items-center gap-2 p-4 max-lg:hidden" aria-label="Levels">
            {data.samples.map((s, i) => (
              <button
                key={`${s.band}-${i}`}
                type="button"
                onClick={() => setLevel(i)}
                aria-pressed={i === level}
                className="flex flex-1 flex-col items-center gap-1.5 rounded-xl p-2 transition-colors hover:bg-surface-3 aria-pressed:bg-surface"
              >
                <span aria-hidden="true" className="flex h-16 w-full items-end justify-center">
                  <span className="w-8 rounded-t-lg bg-linear-to-t from-skill-from to-skill-to transition-opacity" style={{ height: `${Math.max(18, ((s.band - 3) / 6) * 100)}%`, opacity: i === level ? 1 : 0.4 }} />
                </span>
                <BandBadge band={s.band} size="sm" />
                <span className="text-xs font-semibold text-muted">{levelName(i, count)}</span>
              </button>
            ))}
          </Card>
        </aside>

        <div className="min-w-0 space-y-5">
          <Tabs id="sample-level" label="Level" full value={String(level)} onChange={(v) => setLevel(Number(v))} tabs={tabs} />
          <TabPanel tabsId="sample-level" value={String(level)} active className="space-y-5">
            {sample ? (
              <>
                <AnnotatedAnswer key={`${data.id}-${level}`} text={sample.text} band={sample.band} annotations={sample.annotations} level={levelName(level, count)} />
                <ExaminerComments comments={sample.comments} task={data.task} band={sample.band} />
              </>
            ) : null}
          </TabPanel>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            {level > 0 ? (
              <Button variant="ghost" icon={ArrowLeft} onClick={() => setLevel(level - 1)} className="justify-start">Band {data.samples[level - 1]?.band}</Button>
            ) : <span />}
            {nextLevel ? (
              <Button variant="primary" size="lg" iconRight={ArrowRight} onClick={() => setLevel(level + 1)}>See the band {nextLevel.band} answer</Button>
            ) : nextSet ? (
              <Button variant="primary" size="lg" iconRight={ArrowRight} to={sampleRoute(nextSet.id)}>Next sample set</Button>
            ) : (
              <Button variant="primary" size="lg" iconRight={ArrowRight} to={hubRoute(data.task === 'letter' ? 'letters' : 'task2')}>Practise one yourself</Button>
            )}
          </div>

          <Takeaways items={data.takeaways} practiseTo={hubRoute(data.task === 'letter' ? 'letters' : 'task2')} />
        </div>
      </div>
    </Page>
  );
}
