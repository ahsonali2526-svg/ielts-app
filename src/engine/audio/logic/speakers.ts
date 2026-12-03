/**
 * Who is talking: display names, initials, accent labels and one colour per speaker.
 * Colours reuse the skill scopes from the design tokens, so every speaker is themed for light and dark with no
 * new palette: wrap a speaker's avatar or bubble in `style.scope` and use `bg-skill`, `text-skill-ink` inside it.
 */
import type { Accent } from '@/lib/speech';

/** Anything with an id and a name: a listening set's `Speaker` fits as is. */
export interface ScriptSpeaker {
  /** The letter used in the script turns ("A", "B" ...). */
  id: string;
  name: string;
  role?: string;
  gender?: 'female' | 'male';
  accent?: Accent;
}

export interface SpeakerStyle {
  id: string;
  name: string;
  role: string;
  /** One or two letters for the avatar. */
  initial: string;
  /** A `.skill-*` class that colours the speaker's avatar, chip and bubble. */
  scope: string;
  /** 0-based position in the speaker list (-1 for the narrator or an unknown id). */
  index: number;
}

/** Distinct, theme-aware hues in a fixed order: violet, blue, green, amber, magenta, teal. */
export const SPEAKER_SCOPES = ['skill-listening', 'skill-vocabulary', 'skill-reading', 'skill-writing', 'skill-games', 'skill-guide'] as const;

export const NARRATOR_ID = 'narrator';

export const NARRATOR_STYLE: SpeakerStyle = { id: NARRATOR_ID, name: 'Narrator', role: 'Introduction', initial: '', scope: 'skill-mock', index: -1 };

const TITLES = new Set(['dr', 'mr', 'mrs', 'ms', 'miss', 'mx', 'prof', 'professor', 'sir', 'dame']);

/** "Dr Amina Shah" -> "A", "Tom" -> "T", "" -> "?". Titles are skipped so two doctors do not both read "D". */
export function initialOf(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const first = words.find((w) => !TITLES.has(w.toLowerCase().replace(/\.$/, ''))) ?? words[0];
  return first ? first.charAt(0).toUpperCase() : '?';
}

/** Style for every speaker, keyed by id. Unknown ids met later get `styleFor`'s fallback. */
export function speakerStyles(speakers: readonly ScriptSpeaker[]): Record<string, SpeakerStyle> {
  const out: Record<string, SpeakerStyle> = {};
  speakers.forEach((speaker, index) => {
    if (out[speaker.id]) return;
    out[speaker.id] = {
      id: speaker.id,
      name: speaker.name.trim() || `Speaker ${speaker.id}`,
      role: speaker.role?.trim() ?? '',
      initial: initialOf(speaker.name),
      scope: SPEAKER_SCOPES[index % SPEAKER_SCOPES.length] ?? 'skill-listening',
      index,
    };
  });
  return out;
}

/** The style for a turn's speaker id, never undefined (a script may name a speaker the list forgot). */
export function styleFor(styles: Readonly<Record<string, SpeakerStyle>>, id: string): SpeakerStyle {
  if (id === NARRATOR_ID) return NARRATOR_STYLE;
  return styles[id] ?? { id, name: `Speaker ${id}`, role: '', initial: id.charAt(0).toUpperCase() || '?', scope: 'skill-mock', index: -1 };
}

const ACCENT_LABELS: Record<Accent, string> = {
  british: 'British',
  australian: 'Australian',
  american: 'American',
  canadian: 'Canadian',
  'new-zealand': 'New Zealand',
  irish: 'Irish',
};

/** "new-zealand" -> "New Zealand". */
export function accentLabel(accent: Accent | null | undefined): string {
  return accent ? ACCENT_LABELS[accent] : '';
}

const ACCENT_LANGS: Record<Accent, string> = {
  british: 'en-GB',
  australian: 'en-AU',
  american: 'en-US',
  canadian: 'en-CA',
  'new-zealand': 'en-NZ',
  irish: 'en-IE',
};

/** Language tag to ask the engine for when no voice object is available. */
export function accentLang(accent: Accent | null | undefined): string {
  return accent ? ACCENT_LANGS[accent] : 'en-GB';
}

/** The learner's accent setting as `assignVoices` / `pickVoice` want it ('auto' means "use the script's"). */
export function preferredAccent(setting: 'auto' | Accent | undefined): Accent | undefined {
  return setting === undefined || setting === 'auto' ? undefined : setting;
}
