/**
 * Filterable lists of Task 1 visuals, letters, Task 2 questions and band samples. Filters live in the URL query, so
 * the back button and a shared link keep them; every list handles an empty bank and an empty filter result.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { ChartColumn, ChartLine, ChartNoAxesCombined, ChartPie, Map as MapIcon, Table2, Workflow, X } from 'lucide-react';
import { manifest } from '@/content';
import { EmptyArt, TopicArt } from '@/graphics/art';
import { useProgress } from '@/store';
import { Badge, Button, EmptyState, FilterChips, Select, type IconProp } from '@/ui';
import { CardGrid, SampleCard, TaskCard } from './cards';
import { ALL, applyFilters, countBy, filterOptions, itemStatus, latestBands, validFilter, type FilterOption, type ItemStatus } from './hub';
import {
  ESSAY_ORDER, essayShort, PURPOSE_ORDER, purposeLabel, sampleRoute, taskRoute, TONE_ORDER, toneLabel, topicLabel, VISUAL_ORDER, visualLabel,
} from './labels';
import { VisualThumb } from './VisualThumb';

const PAGE = 18;

const VISUAL_ICONS: Record<string, IconProp> = {
  line: ChartLine, bar: ChartColumn, pie: ChartPie, table: Table2, mixed: ChartNoAxesCombined, process: Workflow, map: MapIcon,
};

/** Read and write filter values in the query string (replace, so filters do not pile up in history). */
function useParam(name: string): [string | null, (value: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const set = (value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!value || value === ALL) next.delete(name);
        else next.set(name, value);
        return next;
      },
      { replace: true },
    );
  return [params.get(name), set];
}

/** Status of every writing item, recomputed only when progress changes. */
export function useStatusOf(): (id: string) => ItemStatus {
  const done = useProgress((s) => s.done);
  const drafts = useProgress((s) => s.drafts);
  const attempts = useProgress((s) => s.attempts);
  const bands = useMemo(() => latestBands(attempts), [attempts]);
  return useMemo(() => (id: string) => itemStatus(id, { done, drafts, bands }), [done, drafts, bands]);
}

const chipOptions = (options: readonly FilterOption[], icons?: Record<string, IconProp>) =>
  options.map((o) => ({ value: o.value, label: o.label, count: o.count, icon: icons?.[o.value] }));
const selectOptions = (options: readonly FilterOption[]) => options.map((o) => ({ value: o.value, label: o.value === ALL ? o.label : `${o.label} (${o.count})` }));

interface FilterBarProps {
  chips: ReactNode;
  select?: ReactNode;
}

function FilterBar({ chips, select }: FilterBarProps) {
  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0 flex-1">{chips}</div>
      {select ? <div className="w-full sm:max-w-xs lg:w-64 lg:shrink-0">{select}</div> : null}
    </div>
  );
}

interface ResultsProps<E> {
  label: string;
  all: number;
  items: readonly E[];
  filtered: boolean;
  onClear: () => void;
  noun: string;
  render: (entry: E, index: number) => ReactNode;
}

/** Paged results with a count line, a "show more" button and the two empty states. */
function Results<E>({ label, all, items, filtered, onClear, noun, render }: ResultsProps<E>) {
  const [limit, setLimit] = useState(PAGE);
  if (all === 0) {
    return <EmptyState art={<EmptyArt kind="no-content" size={160} />} title={`No ${noun} yet`} body="New practice arrives with each content update. Try another tab in the meantime." />;
  }
  if (!items.length) {
    return (
      <EmptyState
        art={<EmptyArt kind="no-results" size={160} />}
        title="Nothing matches those filters"
        body="Try a different type or topic."
        action={<Button variant="outline" icon={X} onClick={onClear}>Clear filters</Button>}
      />
    );
  }
  const shown = items.slice(0, limit);
  return (
    <>
      <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <p className="tabular text-sm font-semibold text-muted" aria-live="polite">
          {filtered ? `${items.length} of ${all} ${noun}` : `${all} ${noun}`}
        </p>
        {filtered ? <Button size="sm" variant="ghost" icon={X} onClick={onClear}>Clear filters</Button> : null}
      </div>
      <CardGrid label={label}>{shown.map((e, i) => render(e, i))}</CardGrid>
      {items.length > limit ? (
        <div className="mt-5 flex justify-center">
          <Button variant="outline" onClick={() => setLimit((n) => n + PAGE)}>
            Show {Math.min(PAGE, items.length - limit)} more
          </Button>
        </div>
      ) : null}
    </>
  );
}

const topicChip = (topic: string) => (
  <Badge size="sm" tone="neutral">{topicLabel(topic)}</Badge>
);

export function Task1Browser() {
  const statusOf = useStatusOf();
  const [visualParam, setVisual] = useParam('visual');
  const [topicParam, setTopic] = useParam('topic');
  const list = manifest.task1;
  const visuals = useMemo(() => filterOptions(countBy(list, (e) => e.visualType), VISUAL_ORDER, visualLabel), [list]);
  const topics = useMemo(() => filterOptions(countBy(list, (e) => e.topic), [], topicLabel, 'All topics'), [list]);
  const visual = validFilter(visualParam, visuals);
  const topic = validFilter(topicParam, topics);
  const items = useMemo(() => applyFilters(list, { visualType: visual, topic }), [list, visual, topic]);
  const clear = () => { setVisual(null); setTopic(null); };
  return (
    <>
      <FilterBar
        chips={<FilterChips bleed label="Visual type" options={chipOptions(visuals, VISUAL_ICONS)} value={visual} onChange={setVisual} />}
        select={topics.length > 2 ? <Select aria-label="Topic" options={selectOptions(topics)} value={topic} onValueChange={setTopic} /> : null}
      />
      <Results
        key={`${visual}|${topic}`}
        label="Task 1 questions"
        noun="visuals"
        all={list.length}
        items={items}
        filtered={visual !== ALL || topic !== ALL}
        onClear={clear}
        render={(e, i) => (
          <TaskCard
            key={e.id}
            index={i}
            to={taskRoute('task1', e.id)}
            preview={<VisualThumb type={e.visualType} />}
            title={e.title}
            chips={<><Badge size="sm" tone="skill">{visualLabel(e.visualType)}</Badge>{topicChip(e.topic)}</>}
            status={statusOf(e.id)}
          />
        )}
      />
    </>
  );
}

export function LetterBrowser() {
  const statusOf = useStatusOf();
  const [toneParam, setTone] = useParam('tone');
  const [purposeParam, setPurpose] = useParam('purpose');
  const list = manifest.letters;
  const tones = useMemo(() => filterOptions(countBy(list, (e) => e.tone), TONE_ORDER, toneLabel), [list]);
  const purposes = useMemo(() => filterOptions(countBy(list, (e) => e.purpose), PURPOSE_ORDER, purposeLabel, 'All purposes'), [list]);
  const tone = validFilter(toneParam, tones);
  const purpose = validFilter(purposeParam, purposes);
  const items = useMemo(() => applyFilters(list, { tone, purpose }), [list, tone, purpose]);
  const clear = () => { setTone(null); setPurpose(null); };
  return (
    <>
      <FilterBar
        chips={<FilterChips bleed label="Tone" options={chipOptions(tones)} value={tone} onChange={setTone} />}
        select={purposes.length > 2 ? <Select aria-label="Purpose" options={selectOptions(purposes)} value={purpose} onValueChange={setPurpose} /> : null}
      />
      <Results
        key={`${tone}|${purpose}`}
        label="Letter tasks"
        noun="letters"
        all={list.length}
        items={items}
        filtered={tone !== ALL || purpose !== ALL}
        onClear={clear}
        render={(e, i) => (
          <TaskCard
            key={e.id}
            index={i}
            to={taskRoute('letter', e.id)}
            preview={<TopicArt topic={e.topic} size={56} />}
            title={e.title}
            chips={<><Badge size="sm" tone="skill">{toneLabel(e.tone)}</Badge><Badge size="sm" tone="neutral">{purposeLabel(e.purpose)}</Badge></>}
            status={statusOf(e.id)}
          />
        )}
      />
    </>
  );
}

export function Task2Browser() {
  const statusOf = useStatusOf();
  const [typeParam, setType] = useParam('type');
  const [topicParam, setTopic] = useParam('topic');
  const list = manifest.task2;
  const types = useMemo(() => filterOptions(countBy(list, (e) => e.essayType), ESSAY_ORDER, essayShort), [list]);
  const topics = useMemo(() => filterOptions(countBy(list, (e) => e.topic), [], topicLabel, 'All topics'), [list]);
  const type = validFilter(typeParam, types);
  const topic = validFilter(topicParam, topics);
  const items = useMemo(() => applyFilters(list, { essayType: type, topic }), [list, type, topic]);
  const clear = () => { setType(null); setTopic(null); };
  return (
    <>
      <FilterBar
        chips={<FilterChips bleed label="Essay type" options={chipOptions(types)} value={type} onChange={setType} />}
        select={topics.length > 2 ? <Select aria-label="Topic" options={selectOptions(topics)} value={topic} onValueChange={setTopic} /> : null}
      />
      <Results
        key={`${type}|${topic}`}
        label="Task 2 questions"
        noun="questions"
        all={list.length}
        items={items}
        filtered={type !== ALL || topic !== ALL}
        onClear={clear}
        render={(e, i) => (
          <TaskCard
            key={e.id}
            index={i}
            to={taskRoute('task2', e.id)}
            preview={<TopicArt topic={e.topic} size={56} />}
            title={e.title}
            chips={<><Badge size="sm" tone="skill">{essayShort(e.essayType)}</Badge>{topicChip(e.topic)}</>}
            snippet={e.prompt.split(/\n\s*\n/)[0]}
            status={statusOf(e.id)}
          />
        )}
      />
    </>
  );
}

const SAMPLE_TASKS = ['task2', 'letter'] as const;
const sampleTaskLabel = (t: string) => (t === 'letter' ? 'Letters' : t === 'task2' ? 'Essays' : topicLabel(t));

export function SampleBrowser() {
  const done = useProgress((s) => s.done);
  const [taskParam, setTask] = useParam('kind');
  const [topicParam, setTopic] = useParam('topic');
  const list = manifest.bandSamples;
  const tasks = useMemo(() => filterOptions(countBy(list, (e) => e.task), SAMPLE_TASKS, sampleTaskLabel), [list]);
  const topics = useMemo(() => filterOptions(countBy(list, (e) => e.topic), [], topicLabel, 'All topics'), [list]);
  const task = validFilter(taskParam, tasks);
  const topic = validFilter(topicParam, topics);
  const items = useMemo(() => applyFilters(list, { task, topic }), [list, task, topic]);
  const clear = () => { setTask(null); setTopic(null); };
  return (
    <>
      <FilterBar
        chips={<FilterChips bleed label="Kind of answer" options={chipOptions(tasks)} value={task} onChange={setTask} />}
        select={topics.length > 2 ? <Select aria-label="Topic" options={selectOptions(topics)} value={topic} onValueChange={setTopic} /> : null}
      />
      <Results
        key={`${task}|${topic}`}
        label="Band samples"
        noun="sample sets"
        all={list.length}
        items={items}
        filtered={task !== ALL || topic !== ALL}
        onClear={clear}
        render={(e, i) => (
          <SampleCard
            key={e.id}
            index={i}
            to={sampleRoute(e.id)}
            preview={<TopicArt topic={e.topic} size={56} />}
            title={e.title}
            chips={<><Badge size="sm" tone="skill">{e.task === 'letter' ? 'Letter' : 'Essay'}</Badge>{topicChip(e.topic)}</>}
            bands={e.bands}
            studied={done[`writing/${e.id}`] !== undefined}
          />
        )}
      />
    </>
  );
}
