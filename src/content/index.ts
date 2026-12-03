/**
 * Content access. List screens use `manifest`; detail screens call a loader, which lazy-loads one JSON chunk.
 *
 *   const { data, loading, error } = useContent(() => loadReading(id), [id]);
 */
import { useEffect, useState } from 'react';
import manifestJson from './generated/manifest.json';
import type { Manifest } from './manifest';
import type {
  Article, ArticlePack, BandSample, BandSamplePack, ConfusedPack, ContentFile, CueCard, CueCardPack, FaqPack,
  GrammarLesson, LetterPack, ListeningSet, MistakePack, MythPack, ParaphrasePack, Part1Pack, PronunciationPack,
  ReadingSet, SpeakingPart1, SpellingPack, StudyPlan, StudyPlanPack, Task1Pack, Task2Pack, TipPack, VocabDeck,
  WritingLetter, WritingTask1, WritingTask2,
} from './schema';

export const manifest = manifestJson as unknown as Manifest;

const modules = import.meta.glob<{ default: ContentFile }>('./data/**/*.json');
const cache = new Map<string, Promise<ContentFile>>();

/** Load one data file by its manifest `file` path (e.g. "reading/ac-t01-p1.json"). Cached. */
export function loadFile<T extends ContentFile = ContentFile>(file: string): Promise<T> {
  let p = cache.get(file);
  if (!p) {
    const loader = modules[`./data/${file}`];
    p = loader ? loader().then((mod) => mod.default) : Promise.reject(new Error(`Content file not found: ${file}`));
    p.catch(() => cache.delete(file));
    cache.set(file, p);
  }
  return p as Promise<T>;
}

function entryOf<E extends { id: string; file: string }>(list: readonly E[], id: string, what: string): E {
  const e = list.find((x) => x.id === id);
  if (!e) throw new Error(`Unknown ${what}: ${id}`);
  return e;
}

async function itemOf<T extends { id: string }>(list: readonly { id: string; file: string }[], id: string, what: string): Promise<T> {
  const pack = await loadFile<ContentFile>(entryOf(list, id, what).file);
  const items = (pack as unknown as { items: T[] }).items;
  const it = items.find((x) => x.id === id);
  if (!it) throw new Error(`Unknown ${what}: ${id}`);
  return it;
}

async function allOf<P extends ContentFile>(list: readonly { file: string }[]): Promise<P[]> {
  const files = [...new Set(list.map((e) => e.file))];
  return Promise.all(files.map((f) => loadFile<P>(f)));
}

/* ---- one item ---- */
export const loadReading = (id: string) => loadFile<ReadingSet>(entryOf(manifest.reading, id, 'reading set').file);
export const loadListening = (id: string) => loadFile<ListeningSet>(entryOf(manifest.listening, id, 'listening set').file);
export const loadDeck = (id: string) => loadFile<VocabDeck>(entryOf(manifest.vocabDecks, id, 'vocabulary deck').file);
export const loadGrammar = (id: string) => loadFile<GrammarLesson>(entryOf(manifest.grammar, id, 'grammar lesson').file);
export const loadTask1 = (id: string) => itemOf<WritingTask1>(manifest.task1, id, 'writing task 1');
export const loadLetter = (id: string) => itemOf<WritingLetter>(manifest.letters, id, 'letter task');
export const loadTask2 = (id: string) => itemOf<WritingTask2>(manifest.task2, id, 'essay task');
export const loadBandSample = (id: string) => itemOf<BandSample>(manifest.bandSamples, id, 'band sample');
export const loadPart1 = (id: string) => itemOf<SpeakingPart1>(manifest.part1, id, 'speaking topic');
export const loadCueCard = (id: string) => itemOf<CueCard>(manifest.cueCards, id, 'cue card');
export const loadArticle = (id: string) => itemOf<Article>(manifest.articles, id, 'article');
export const loadStudyPlan = (id: string) => itemOf<StudyPlan>(manifest.studyPlans, id, 'study plan');

/* ---- whole collections (each resolves to the list of packs/files of that kind) ---- */
export const loadAllDecks = () => allOf<VocabDeck>(manifest.vocabDecks);
export const loadConfused = () => allOf<ConfusedPack>(manifest.confused);
export const loadSpelling = () => allOf<SpellingPack>(manifest.spelling);
export const loadParaphrase = () => allOf<ParaphrasePack>(manifest.paraphrase);
export const loadMistakes = () => allOf<MistakePack>(manifest.mistakes);
export const loadPronunciation = () => allOf<PronunciationPack>(manifest.pronunciation);
export const loadFaq = () => allOf<FaqPack>(manifest.faq);
export const loadMyths = () => allOf<MythPack>(manifest.myths);
export const loadTips = () => allOf<TipPack>(manifest.tips);
export const loadAllTask1 = () => allOf<Task1Pack>(manifest.task1);
export const loadAllLetters = () => allOf<LetterPack>(manifest.letters);
export const loadAllTask2 = () => allOf<Task2Pack>(manifest.task2);
export const loadAllBandSamples = () => allOf<BandSamplePack>(manifest.bandSamples);
export const loadAllPart1 = () => allOf<Part1Pack>(manifest.part1);
export const loadAllCueCards = () => allOf<CueCardPack>(manifest.cueCards);
export const loadAllArticles = () => allOf<ArticlePack>(manifest.articles);
export const loadAllStudyPlans = () => allOf<StudyPlanPack>(manifest.studyPlans);

export interface ContentState<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | undefined;
}

/** Run an async content loader inside a component. Re-runs when `deps` change; ignores stale results. */
export function useContent<T>(load: () => Promise<T>, deps: readonly unknown[]): ContentState<T> {
  const [state, setState] = useState<ContentState<T>>({ data: undefined, loading: true, error: undefined });
  useEffect(() => {
    let live = true;
    setState((s) => (s.loading ? s : { data: undefined, loading: true, error: undefined }));
    Promise.resolve()
      .then(load)
      .then(
        (data) => { if (live) setState({ data, loading: false, error: undefined }); },
        (error: unknown) => { if (live) setState({ data: undefined, loading: false, error: error instanceof Error ? error : new Error(String(error)) }); },
      );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

export * from './constants';
export type * from './schema';
export type * from './manifest';
