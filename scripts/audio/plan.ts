/**
 * Step 1 of the recorded audio (see scripts/audio/VOICES.md): work out every clip the app needs.
 *
 *   npx tsx scripts/audio/plan.ts            -> .audio/plan.json
 *
 * One clip per listening turn (and per narrator introduction), one per examiner sentence. Each clip's id is a hash
 * of the generator version, bitrate, voice and the exact text it says, so a clip already in the CI cache is reused
 * and only new or changed text is voiced again. synth.py (step 2) voices the missing clips and writes the app's
 * manifest into public/audio/.
 */
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hash64, phraseKey, scriptKey } from '../../src/lib/speech/recorded/keys';
import { normaliseForSpeech } from '../../src/lib/speech/text';
import { assignScriptVoices, type Catalogue } from './mapping';
import { examinerSentences, type PhraseCueCard, type PhrasePart1Topic } from './phrases';
import { speakable } from './speakable';

/** Bump when anything about how clips sound changes (voice settings, encoding), so every clip is made again. */
export const GENERATOR = 'c9-piper-1';
/** Piper reads quickly (over 200 words a minute): a little slower suits learners and the IELTS pace. */
export const LENGTH_SCALE = 1.15;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export interface PlanClip {
  id: string;
  voice: string;
  text: string;
}

export interface Plan {
  generator: string;
  bitrate: number;
  lengthScale: number;
  source: string;
  models: Catalogue['models'];
  voices: Catalogue['voices'];
  clips: PlanClip[];
  manifest: {
    v: 1;
    base: string;
    voices: Record<string, { accent: string; gender: string }>;
    scripts: Record<string, { id: string; voices: Record<string, string>; clips: string[] }>;
    phrases: Record<string, string>;
  };
}

interface ListeningFile {
  kind: string;
  id: string;
  scenario?: string;
  speakers: { id: string; gender?: string; accent?: string }[];
  script: { speaker: string; text: string }[];
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.json')) out.push(p);
  }
  return out;
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;

export interface PlanInput {
  catalogue: Catalogue;
  listening: readonly ListeningFile[];
  part1: readonly PhrasePart1Topic[];
  cards: readonly PhraseCueCard[];
  bitrate: number;
}

/** The whole plan from content (pure, for the tests). */
export function buildPlan({ catalogue, listening, part1, cards, bitrate }: PlanInput): Plan {
  const clips = new Map<string, PlanClip>();
  const usedVoices = new Set<string>();
  const clipFor = (voice: string, raw: string): string => {
    const v = catalogue.voices[voice];
    if (!v) throw new Error(`Unknown voice ${voice}`);
    const text = speakable(normaliseForSpeech(raw));
    if (!text) throw new Error(`Nothing to say for voice ${voice}: "${raw}"`);
    const id = hash64([GENERATOR, bitrate, LENGTH_SCALE, voice, v.model, v.speaker ?? '', text].join('\u001f'));
    if (!clips.has(id)) clips.set(id, { id, voice, text });
    usedVoices.add(voice);
    return id;
  };

  const scripts: Plan['manifest']['scripts'] = {};
  for (const set of listening) {
    const scenario = typeof set.scenario === 'string' ? set.scenario.trim() : '';
    const voices = assignScriptVoices(catalogue, set.id, set.speakers, scenario.length > 0);
    const ids: string[] = [];
    if (scenario) ids.push(clipFor(voices.narrator ?? '', scenario));
    for (const turn of set.script) {
      const voice = voices[turn.speaker];
      if (!voice) throw new Error(`${set.id}: turn by unknown speaker ${turn.speaker}`);
      ids.push(clipFor(voice, turn.text));
    }
    scripts[scriptKey({ scenario: set.scenario, speakers: set.speakers, script: set.script })] = { id: set.id, voices, clips: ids };
  }

  const phrases: Record<string, string> = {};
  for (const sentence of examinerSentences(part1, cards)) {
    if (!normaliseForSpeech(sentence)) continue;
    phrases[phraseKey(sentence)] = clipFor(catalogue.examiner, sentence);
  }

  const voices: Plan['manifest']['voices'] = {};
  const planVoices: Catalogue['voices'] = {};
  const models: Catalogue['models'] = {};
  for (const id of [...usedVoices].sort()) {
    const v = catalogue.voices[id];
    if (!v) continue;
    voices[id] = { accent: v.accent, gender: v.gender };
    planVoices[id] = v;
    const m = catalogue.models[v.model];
    if (!m) throw new Error(`Voice ${id} uses unknown model ${v.model}`);
    models[v.model] = m;
  }

  return {
    generator: GENERATOR,
    bitrate,
    lengthScale: LENGTH_SCALE,
    source: catalogue.source,
    models,
    voices: planVoices,
    clips: [...clips.values()],
    manifest: { v: 1, base: 'c/', voices, scripts, phrases },
  };
}

/** Content from src/content/data, read the way the content index reads it. */
export function readContent(): Pick<PlanInput, 'listening' | 'part1' | 'cards'> {
  const data = join(root, 'src/content/data');
  const listening: ListeningFile[] = [];
  const part1: PhrasePart1Topic[] = [];
  const cards: PhraseCueCard[] = [];
  for (const file of walk(data)) {
    const json = readJson<{ kind?: string; items?: unknown[] }>(file);
    if (json.kind === 'listening') listening.push(json as unknown as ListeningFile);
    else if (json.kind === 'speaking-part1') part1.push(...((json.items ?? []) as PhrasePart1Topic[]));
    else if (json.kind === 'cue-cards') cards.push(...((json.items ?? []) as PhraseCueCard[]));
  }
  return { listening, part1, cards };
}

function main(): void {
  const catalogue = readJson<Catalogue>(join(root, 'scripts/audio/voices.json'));
  const bitrate = Number(process.env.AUDIO_BITRATE ?? 24);
  if (!Number.isFinite(bitrate) || bitrate < 16 || bitrate > 64) throw new Error(`AUDIO_BITRATE must be 16..64 (kbit/s), not ${process.env.AUDIO_BITRATE}`);
  const plan = buildPlan({ catalogue, ...readContent(), bitrate });
  const out = join(root, '.audio/plan.json');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(plan, null, 1)}\n`);
  const chars = plan.clips.reduce((sum, c) => sum + c.text.length, 0);
  const words = plan.clips.reduce((sum, c) => sum + c.text.split(/\s+/).length, 0);
  console.log(
    `Audio plan: ${Object.keys(plan.manifest.scripts).length} scripts, ${Object.keys(plan.manifest.phrases).length} examiner sentences, ` +
      `${plan.clips.length} distinct clips (${words} words, ${chars} characters), ${Object.keys(plan.voices).length} voices from ${Object.keys(plan.models).length} models, ${bitrate} kbit/s`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
