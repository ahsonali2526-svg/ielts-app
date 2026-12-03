/**
 * Voices: loading them (they arrive late and unreliably), working out what each one is (accent, gender, quality)
 * from its name across Chrome, Edge, Safari and Android, and choosing the right one for each speaker.
 */
import type { Accent } from '@/content/schema';
import { clamp, getSynth, isOnline, now } from './env';

export type { Accent };
export type VoiceGender = 'female' | 'male';

const names = (list: string) => new Set(list.split(' '));

/* ------------------------------------------------------------------ voices: loading */

export interface LoadVoicesOptions {
  /** How long to wait for the engine to list its voices. Default 2500 ms. */
  timeoutMs?: number;
  /** Return every language, not only English. Default false. */
  allLanguages?: boolean;
  /** Ignore the cache and ask the engine again. */
  refresh?: boolean;
}

const VOICE_POLL_MS = 120;

let voiceCache: SpeechSynthesisVoice[] | null = null;
let voicePending: Promise<SpeechSynthesisVoice[]> | null = null;
let voiceWatch = false;
const voiceSubscribers = new Set<(voices: SpeechSynthesisVoice[]) => void>();

const normLang = (lang: string) => lang.toLowerCase().replace(/_/g, '-');
const isEnglish = (voice: SpeechSynthesisVoice) => /^en(?:-|$)/.test(normLang(voice.lang ?? ''));

function readVoices(synth: SpeechSynthesis): SpeechSynthesisVoice[] {
  try {
    const seen = new Set<string>();
    const out: SpeechSynthesisVoice[] = [];
    for (const voice of Array.from(synth.getVoices() ?? [])) {
      if (!voice || typeof voice.name !== 'string') continue;
      const key = `${voice.voiceURI}|${voice.name}|${voice.lang}`; // Android lists some voices twice
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(voice);
    }
    return out;
  } catch {
    return [];
  }
}

function watchVoices(synth: SpeechSynthesis): void {
  if (voiceWatch) return;
  voiceWatch = true;
  const onChange = () => {
    const voices = readVoices(synth);
    if (voices.length === 0) return;
    voiceCache = voices;
    const english = voices.filter(isEnglish);
    for (const listener of voiceSubscribers) {
      try {
        listener(english);
      } catch {
        /* a broken subscriber must not stop the others */
      }
    }
  };
  try {
    // Old Safari exposes speechSynthesis without EventTarget methods.
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', onChange);
    else synth.onvoiceschanged = onChange;
  } catch {
    /* polling in loadVoices still works */
  }
}

/**
 * The device's voices (English only by default). Resolves with `[]` when speech is unsupported or no voice turns up
 * in time; an empty answer is not cached, so calling again later retries.
 */
export function loadVoices(options: LoadVoicesOptions = {}): Promise<SpeechSynthesisVoice[]> {
  const pick = (voices: SpeechSynthesisVoice[]) => (options.allLanguages ? voices.slice() : voices.filter(isEnglish));
  const synth = getSynth();
  if (!synth) return Promise.resolve([]);
  watchVoices(synth);
  if (voiceCache && !options.refresh) return Promise.resolve(pick(voiceCache));

  if (!voicePending) {
    const timeoutMs = Math.max(0, options.timeoutMs ?? 2500);
    voicePending = new Promise<SpeechSynthesisVoice[]>((resolve) => {
      const started = now();
      const attempt = () => {
        const voices = readVoices(synth);
        if (voices.length > 0) {
          voiceCache = voices;
          resolve(voices);
        } else if (now() - started >= timeoutMs) resolve([]);
        else setTimeout(attempt, VOICE_POLL_MS);
      };
      attempt();
    }).finally(() => {
      voicePending = null;
    });
  }
  return voicePending.then(pick);
}

/** Voices already known, without waiting (English only). */
export function getVoicesNow(): SpeechSynthesisVoice[] {
  const synth = getSynth();
  if (!synth) return [];
  if (!voiceCache) {
    const voices = readVoices(synth);
    if (voices.length > 0) voiceCache = voices;
  }
  return (voiceCache ?? []).filter(isEnglish);
}

/** Be told when the voice list changes (Edge adds its online voices late). Returns an unsubscribe function. */
export function onVoicesChanged(listener: (voices: SpeechSynthesisVoice[]) => void): () => void {
  const synth = getSynth();
  if (synth) watchVoices(synth);
  voiceSubscribers.add(listener);
  return () => {
    voiceSubscribers.delete(listener);
  };
}

/* ------------------------------------------------------------------ voices: what we know about them */

const ACCENT_TAG: Record<Accent, string> = {
  british: 'en-gb',
  australian: 'en-au',
  american: 'en-us',
  canadian: 'en-ca',
  'new-zealand': 'en-nz',
  irish: 'en-ie',
};

/** When the exact accent is missing, the nearest-sounding ones first. */
const ACCENT_FALLBACKS: Record<Accent, readonly string[]> = {
  british: ['en-gb', 'en-ie', 'en-au', 'en-nz', 'en-za', 'en-in', 'en-sg', 'en-ca', 'en-us'],
  australian: ['en-au', 'en-nz', 'en-gb', 'en-ie', 'en-za', 'en-sg', 'en-in', 'en-ca', 'en-us'],
  'new-zealand': ['en-nz', 'en-au', 'en-gb', 'en-ie', 'en-za', 'en-sg', 'en-in', 'en-ca', 'en-us'],
  irish: ['en-ie', 'en-gb', 'en-au', 'en-nz', 'en-za', 'en-ca', 'en-us', 'en-in'],
  american: ['en-us', 'en-ca', 'en-gb', 'en-ie', 'en-au', 'en-nz', 'en-in'],
  canadian: ['en-ca', 'en-us', 'en-gb', 'en-ie', 'en-au', 'en-nz', 'en-in'],
};

/** First names used by Apple, Microsoft (desktop and Edge online) and other vendors for their English voices. */
const FEMALE_NAMES = names(
  'samantha victoria allison ava susan zoe nicky joelle noelle kate serena martha stephanie karen matilda catherine ' +
    'moira tessa fiona veena sangeeta isha kathy princess agnes vicki flo sandy shelley grandma ' +
    'zira hazel linda heera sonia libby maisie aria jenny michelle ana emma natasha clara emily molly neerja leah ' +
    'luna yan asilia ezinne rosa imani mia olivia abbi bella hollie annette carly elsie freya joanne kim tina jane ' +
    'nancy sara amber ashley cora elizabeth monica alice amy joanna kendra kimberly salli ivy nicole raveena aditi',
);
const MALE_NAMES = names(
  'alex daniel oliver arthur tom fred lee gordon rishi aaron evan nathan albert bruce ralph junior jamie malcolm ' +
    'eddy reed rocko grandpa ' +
    'david mark george james richard sean ravi ryan thomas guy christopher eric roger steffan andrew brian william ' +
    'liam connor mitchell prabhat luke wayne sam chilemba abeo elimu alfie elliot ethan noah darren duncan ken neil ' +
    'tim davis tony jason brandon jacob joey justin matthew russell geraint kevin stephen',
);

/** Google TTS (Android) voice codes, as in "en-gb-x-rjs-local". */
const ANDROID_FEMALE = names('sfg iob iog tpc tpf gba gbc gbg fis aua auc ena enc ahp cxx');
const ANDROID_MALE = names('iom iol tpd gbb gbd rjs aub aud end ene');

/** Apple's joke voices and the old robotic ones: never use these for a listening test unless nothing else exists. */
const NOVELTY_NAMES = new Set([
  'albert', 'bad news', 'bahh', 'bells', 'boing', 'bubbles', 'cellos', 'deranged', 'wobble', 'good news',
  'hysterical', 'jester', 'organ', 'pipe organ', 'superstar', 'trinoids', 'whisper', 'zarvox', 'junior', 'ralph',
  'kathy', 'princess', 'fred',
]);
/** Apple's Eloquence family: clear but robotic. */
const ELOQUENCE_NAMES = names('eddy flo grandma grandpa reed rocko sandy shelley');

/** Voices that failed during this visit (for example a network voice while offline): avoided from then on. */
const brokenVoices = new Set<string>();

/** Internal: the engine reports a voice that produced no audio so later picks steer clear of it. */
export function markVoiceBroken(voice: SpeechSynthesisVoice): void {
  brokenVoices.add(voiceIdentity(voice));
}

/** Internal: has this voice already failed during this visit? */
export function isVoiceBroken(voice: SpeechSynthesisVoice): boolean {
  return brokenVoices.has(voiceIdentity(voice));
}

/**
 * A stable name for the speaker behind a voice, without quality or vendor decoration, so that
 * "Daniel" and "Daniel (Enhanced)", or "en-gb-x-rjs-local" and "en-gb-x-rjs-network", count as the same person.
 */
export function voiceIdentity(voice: SpeechSynthesisVoice): string {
  return baseName(voice.name ?? '').toLowerCase();
}

/** The voice's name without vendor, quality and language decoration, original capitals kept. */
function baseName(name: string): string {
  const raw = name.trim();
  if (/^[a-z]{2,3}[-_][a-z]{2}-x-/i.test(raw)) return raw.replace(/-(?:local|network)$/i, '');
  let base = raw.replace(/\s+-\s+.*$/, ''); // " - English (United States)"
  // "Daniel (Enhanced)", "Eddy (English (UK))": the person is the part before the brackets. But eSpeak calls its
  // voices "English (Great Britain)", where the brackets are all that tells them apart, so those stay whole.
  const head = (base.split('(')[0] ?? '').trim();
  if (head && !/^english$/i.test(head)) base = head;
  base = base
    .replace(/\b(?:microsoft|online|desktop|mobile)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return base || raw;
}

/** Best guess at a voice's gender from its name, or null when the name gives nothing away. */
export function voiceGender(voice: SpeechSynthesisVoice): VoiceGender | null {
  const name = (voice.name ?? '').toLowerCase();
  const uri = (voice.voiceURI ?? '').toLowerCase();
  const words = name.split(/[^a-z]+/).filter(Boolean);
  if (words.includes('female') || words.includes('woman')) return 'female';
  if (words.includes('male') || words.includes('man')) return 'male';
  const code = /[a-z]{2,3}[-_][a-z]{2}-x-([a-z]{3})(?![a-z])/.exec(name) ?? /[a-z]{2,3}[-_][a-z]{2}-x-([a-z]{3})(?![a-z])/.exec(uri);
  if (code?.[1]) {
    if (ANDROID_FEMALE.has(code[1])) return 'female';
    if (ANDROID_MALE.has(code[1])) return 'male';
  }
  if (name.startsWith('google us english')) return 'female';
  for (const word of words) {
    if (FEMALE_NAMES.has(word)) return 'female';
    if (MALE_NAMES.has(word)) return 'male';
  }
  if (/female/.test(uri)) return 'female'; // com.apple.ttsbundle.siri_female_en-GB_compact
  if (/(?:^|[^a-z])male/.test(uri)) return 'male';
  return null;
}

/** Two-part language tag, lower case: "en_GB" -> "en-gb", "en-GB-u-sd-gbsct" -> "en-gb". */
function langTag(voice: SpeechSynthesisVoice): string {
  const tag = normLang(voice.lang ?? '');
  if (tag === 'en-scotland') return 'en-gb';
  const parts = tag.split('-');
  const region = parts[1];
  return region && region.length === 2 ? `${parts[0]}-${region}` : (parts[0] ?? '');
}

/** The IELTS accent a voice speaks with, or null for other varieties of English. */
export function voiceAccent(voice: SpeechSynthesisVoice): Accent | null {
  const tag = langTag(voice);
  for (const accent of Object.keys(ACCENT_TAG) as Accent[]) if (ACCENT_TAG[accent] === tag) return accent;
  return null;
}

function qualityScore(voice: SpeechSynthesisVoice, online: boolean): number {
  const name = (voice.name ?? '').toLowerCase();
  const uri = (voice.voiceURI ?? '').toLowerCase();
  const id = voiceIdentity(voice);
  const both = `${name} ${uri}`;
  let score = 15; // an ordinary local voice
  if (NOVELTY_NAMES.has(id)) score = -400;
  else if (/espeak|speech-dispatcher|speechd|festival|mbrola|flite|pico/.test(both)) score = -100;
  else if (uri.includes('eloquence') || ELOQUENCE_NAMES.has(id)) score = -110;
  else if (/natural|neural/.test(both)) score = 60;
  else if (/premium/.test(both)) score = 55;
  else if (/siri/.test(both)) score = 50;
  else if (/enhanced/.test(both)) score = 45;
  else if (name.startsWith('microsoft ')) score = 20;
  else if (uri.includes('compact')) score = 18;
  else if (/-network$/.test(name)) score = 16;
  // Chrome's network voices: fine to listen to, but slower to start, no word events, and the 15 s cut-off bug.
  else if (name.startsWith('google ')) score = 14;
  if (voice.localService === false && !online) score -= 300; // a remote voice cannot speak offline
  if (brokenVoices.has(id)) score -= 250;
  if (voice.default) score += 3;
  return score;
}

export type VoiceQuality = 'natural' | 'good' | 'basic' | 'poor';

const REGION_NAMES: Readonly<Record<string, string>> = {
  'en-gb': 'British', 'en-us': 'American', 'en-au': 'Australian', 'en-ca': 'Canadian', 'en-nz': 'New Zealand',
  'en-ie': 'Irish', 'en-in': 'Indian', 'en-za': 'South African', 'en-sg': 'Singaporean', 'en-ng': 'Nigerian',
};

export interface VoiceInfo {
  /** Short display name: "Sonia", "Google UK English Female". */
  label: string;
  accent: Accent | null;
  /** Language tag as reported, normalised: "en-GB". */
  lang: string;
  gender: VoiceGender | null;
  quality: VoiceQuality;
  /** False for voices that need a connection. */
  offline: boolean;
}

/** Display facts about a voice, for a voice picker or a "now playing" label. */
export function describeVoice(voice: SpeechSynthesisVoice): VoiceInfo {
  const score = qualityScore(voice, true);
  const id = voiceIdentity(voice);
  const [lang, region] = normLang(voice.lang ?? '').split('-');
  const android = /-x-([a-z0-9]+)/.exec(id);
  const label = android?.[1]
    ? `${REGION_NAMES[langTag(voice)] ?? 'English'} voice ${android[1].toUpperCase()}` // "British voice RJS"
    : baseName(voice.name ?? '');
  return {
    label,
    accent: voiceAccent(voice),
    lang: region ? `${lang}-${region.toUpperCase()}` : (lang ?? ''),
    gender: voiceGender(voice),
    quality: score >= 40 ? 'natural' : score >= 10 ? 'good' : score >= -50 ? 'basic' : 'poor',
    offline: voice.localService !== false,
  };
}

/* ------------------------------------------------------------------ voices: choosing */

export interface VoiceCriteria {
  accent?: Accent;
  gender?: VoiceGender;
  /**
   * Voices to steer away from (names, voiceURIs or `voiceIdentity` values), typically the ones other speakers
   * already use. A preference, not a ban: an avoided voice is still returned when every sensible alternative is
   * avoided too.
   */
  avoid?: readonly string[];
  /** Override `navigator.onLine` (remote voices are skipped when offline). */
  online?: boolean;
}

interface Candidate {
  voice: SpeechSynthesisVoice;
  id: string;
  score: number;
  gender: 'match' | 'unknown' | 'mismatch';
  /** Right gender (or unknown) and not a joke, offline-remote or broken voice. */
  ok: boolean;
}

function accentScore(tag: string, accent: Accent): number {
  const i = ACCENT_FALLBACKS[accent].indexOf(tag);
  if (i === 0) return 100;
  if (i > 0) return Math.max(30, 76 - i * 8);
  return tag === 'en' ? 34 : 26;
}

function rankVoices(voices: readonly SpeechSynthesisVoice[], criteria: VoiceCriteria): Candidate[] {
  const online = criteria.online ?? isOnline();
  const out: Candidate[] = [];
  for (const voice of voices) {
    if (!voice || !isEnglish(voice)) continue;
    const tag = langTag(voice);
    // With no accent asked for, lean British (the app's house accent) but only gently.
    const accent = criteria.accent ? accentScore(tag, criteria.accent) : accentScore(tag, 'british') * 0.3;
    const known = voiceGender(voice);
    const gender: Candidate['gender'] = !criteria.gender || known === null ? 'unknown' : known === criteria.gender ? 'match' : 'mismatch';
    // Gender outranks accent: questions say "the woman" and "the man", so the voices must agree with them.
    const genderScore = !criteria.gender ? 0 : gender === 'match' ? 120 : gender === 'unknown' ? 45 : -60;
    const quality = qualityScore(voice, online);
    out.push({ voice, id: voiceIdentity(voice), score: accent + genderScore + quality, gender, ok: gender !== 'mismatch' && quality > -200 });
  }
  return out.sort((a, b) => b.score - a.score); // stable: ties keep the engine's own order
}

function avoidMatcher(avoid: readonly string[] | undefined): (candidate: Candidate) => boolean {
  if (!avoid || avoid.length === 0) return () => false;
  const set = new Set(avoid.map((entry) => entry.toLowerCase().trim()));
  return (c) => set.has(c.id) || set.has((c.voice.name ?? '').toLowerCase()) || set.has((c.voice.voiceURI ?? '').toLowerCase());
}

/**
 * The best voice for an accent and gender, or null when the device has no English voice at all (the browser then
 * picks one itself from the language tag).
 */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], criteria: VoiceCriteria = {}): SpeechSynthesisVoice | null {
  const ranked = rankVoices(voices, criteria);
  const avoided = avoidMatcher(criteria.avoid);
  const choice =
    ranked.find((c) => c.ok && !avoided(c)) ?? ranked.find((c) => c.ok) ?? ranked.find((c) => !avoided(c)) ?? ranked[0];
  return choice ? choice.voice : null;
}

/** Anything with an id, a gender and an accent: a `Speaker` from a listening set fits. */
export interface SpeakerLike {
  id: string;
  gender?: VoiceGender;
  accent?: Accent;
}

/** How one speaker should sound. */
export interface SpeakerVoice {
  voice: SpeechSynthesisVoice | null;
  /** 0..2, 1 is the voice's own pitch. */
  pitch: number;
  /** Multiplier on the session rate (about 0.9..1.1). */
  rate: number;
  /** True when another speaker has to use the same voice (pitch and rate then differ to tell them apart). */
  shared: boolean;
}

/** Key of the narrator's entry in the result of `assignVoices`. */
export const NARRATOR = 'narrator';

/** Pitch and rate offsets for the 2nd, 3rd ... speaker on one voice. The sign flips for male speakers. */
const SHARE_VARIANTS: readonly { pitch: number; rate: number }[] = [
  { pitch: 0.25, rate: 0.94 },
  { pitch: -0.22, rate: 1.06 },
  { pitch: 0.4, rate: 1 },
  { pitch: -0.35, rate: 0.97 },
  { pitch: 0.12, rate: 1.1 },
];

/**
 * Give every speaker of a script their own voice where the device has enough of them, matching gender first and
 * accent second. Speakers who must share a voice get a different pitch and pace so they still sound like two people.
 * The result also has a `narrator` entry (a voice nobody else uses when possible).
 *
 * @param preferredAccent the learner's accent setting; overrides each speaker's scripted accent ('auto' = undefined)
 */
export function assignVoices(
  speakers: readonly SpeakerLike[],
  voices: readonly SpeechSynthesisVoice[],
  preferredAccent?: Accent,
): Record<string, SpeakerVoice> {
  const result: Record<string, SpeakerVoice> = {};
  const users = new Map<string, string[]>(); // voice identity -> speaker ids, in assignment order
  const unique = speakers.filter((s, i) => speakers.findIndex((o) => o.id === s.id) === i);
  const rankings = new Map<string, Candidate[]>();
  for (const s of unique) rankings.set(s.id, rankVoices(voices, { accent: preferredAccent ?? s.accent, gender: s.gender }));

  const place = (speaker: SpeakerLike, candidate: Candidate | undefined) => {
    const id = candidate ? candidate.id : '';
    const list = users.get(id) ?? [];
    const position = list.length;
    list.push(speaker.id);
    users.set(id, list);
    // A voice of the wrong gender is a last resort: shift its pitch so it at least hints at the right one.
    let pitch = candidate?.gender === 'mismatch' ? (speaker.gender === 'female' ? 1.3 : 0.75) : 1;
    // Unnamed voices (Android lists one per country) are nearly always female: lower them a little for a man, so
    // "the man" and "the woman" in a conversation do not sound alike.
    if (speaker.gender === 'male' && (!candidate || voiceGender(candidate.voice) === null)) pitch = 0.85;
    let rate = 1;
    const variant = position > 0 ? SHARE_VARIANTS[(position - 1) % SHARE_VARIANTS.length] : undefined;
    if (variant) {
      pitch += speaker.gender === 'male' ? -variant.pitch : variant.pitch;
      rate = variant.rate;
    }
    result[speaker.id] = { voice: candidate ? candidate.voice : null, pitch: clamp(pitch, 0.5, 1.6), rate, shared: false };
  };

  /** Voices worth considering for a speaker: the right gender and decent quality, unless there are none. */
  const poolFor = (speaker: SpeakerLike): Candidate[] => {
    const ranked = rankings.get(speaker.id) ?? [];
    const ok = ranked.filter((c) => c.ok);
    return ok.length > 0 ? ok : ranked;
  };

  // Most confident match first, so a speaker with an exact voice is not robbed by one who would take anything.
  const waiting = unique.slice();
  while (waiting.length > 0) {
    let bestIndex = -1;
    let best: Candidate | null = null;
    for (let i = 0; i < waiting.length; i += 1) {
      const speaker = waiting[i];
      if (!speaker) continue;
      const free = poolFor(speaker).find((c) => !users.has(c.id));
      if (free && (best === null || free.score > best.score)) {
        best = free;
        bestIndex = i;
      }
    }
    if (best !== null) {
      const [speaker] = waiting.splice(bestIndex, 1);
      if (speaker) place(speaker, best);
      continue;
    }
    // Every sensible voice is taken: share the one with the fewest users.
    const speaker = waiting.shift();
    if (!speaker) break;
    const shared = poolFor(speaker)
      .slice()
      .sort((a, b) => (users.get(a.id)?.length ?? 0) - (users.get(b.id)?.length ?? 0) || b.score - a.score)[0];
    place(speaker, shared);
  }

  for (const list of users.values()) {
    if (list.length < 2) continue;
    for (const id of list) {
      const entry = result[id];
      if (entry) entry.shared = true;
    }
  }

  // Narrator: neutral British by default, a voice of their own when there is one to spare.
  const narratorRanked = rankVoices(voices, { accent: preferredAccent ?? 'british' });
  const narratorOk = narratorRanked.filter((c) => c.ok);
  const narratorPool = narratorOk.length > 0 ? narratorOk : narratorRanked;
  const narrator = narratorPool.find((c) => !users.has(c.id)) ?? narratorPool[0];
  result[NARRATOR] = {
    voice: narrator ? narrator.voice : null,
    pitch: 1,
    rate: 0.97,
    shared: narrator ? users.has(narrator.id) : unique.length > 0,
  };
  return result;
}
