/**
 * Defensive readers over src/data/facts.json. The file is research output that is still being re-verified, so any
 * key may be missing or reshaped: every reader takes the source as `unknown`, checks each field and returns an empty
 * list or `null` instead of throwing. Screens show an EmptyState when a data set comes back empty.
 */
import factsJson from '@/data/facts.json';
import type { BandKind } from '@/lib/scoring';

export const FACTS: unknown = factsJson;

type Dict = Record<string, unknown>;

const isDict = (value: unknown): value is Dict => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function at(source: unknown, ...keys: string[]): unknown {
  let current = source;
  for (const key of keys) {
    if (!isDict(current)) return undefined;
    current = current[key];
  }
  return current;
}

const texts = (value: unknown): string[] =>
  list(value).flatMap((v) => {
    const t = text(v);
    return t ? [t] : [];
  });

/** `YYYY-MM-DD` the facts were last checked, or `null`. */
export function lastVerified(source: unknown = FACTS): string | null {
  const value = text(at(source, 'lastVerified'));
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

export function notAffiliated(source: unknown = FACTS): string | null {
  return text(at(source, 'conventions', 'notAffiliated'));
}

/* ------------------------------------------------------------------ scoring */

export function rawDisclaimer(source: unknown = FACTS): string | null {
  return text(at(source, 'rawToBand', 'disclaimer'));
}

export function rowConfidence(kind: BandKind, source: unknown = FACTS): string | null {
  return text(at(source, 'rawToBand', 'rowConfidence', kind));
}

export function belowFloorNote(source: unknown = FACTS): string | null {
  return text(at(source, 'rawToBand', 'belowFloor'));
}

export interface Anchor {
  band: number;
  correct: number;
}

/** Published average marks at a few bands (the "official" points of each table). */
export function officialAnchors(kind: BandKind, source: unknown = FACTS): Anchor[] {
  return list(at(source, 'rawToBand', 'officialAnchors', kind)).flatMap((row) => {
    const band = num(at(row, 'band'));
    const correct = num(at(row, 'correct'));
    return band !== null && correct !== null ? [{ band, correct }] : [];
  });
}

export function overallRuleText(source: unknown = FACTS): string | null {
  return text(at(source, 'overallRounding', 'rule'));
}

export function targetShortcutText(source: unknown = FACTS): string | null {
  return text(at(source, 'overallRounding', 'targetShortcut'));
}

export function scoringSources(source: unknown = FACTS): string[] {
  return [...new Set([...texts(at(source, 'rawToBand', 'sources')), ...texts(at(source, 'overallRounding', 'sources'))])];
}

/* ------------------------------------------------------------------ requirements */

export type Confidence = 'high' | 'medium' | 'low';

export interface Requirement {
  purpose: string;
  country: string;
  testType: string;
  typical: string;
  notes: string;
  /** Where the figures come from: "Page title, https://..." (older rows may hold a bare link or a note). */
  source: string;
  confidence: Confidence;
  /** `YYYY-MM-DD` the row was last checked against the page in `source`, or `null` when it has not been. */
  checkedOn: string | null;
}

const confidenceOf = (value: unknown): Confidence => (value === 'high' || value === 'medium' ? value : 'low');

/** Every usable requirement row (a row needs at least a purpose and a typical score). */
export function requirementRows(source: unknown = FACTS): Requirement[] {
  return list(at(source, 'requirements')).flatMap((row) => {
    const purpose = text(at(row, 'purpose'));
    const typical = text(at(row, 'typical'));
    if (!purpose || !typical) return [];
    return [{
      purpose,
      typical,
      country: text(at(row, 'country')) ?? 'Various',
      testType: text(at(row, 'testType')) ?? '',
      notes: text(at(row, 'notes')) ?? '',
      source: text(at(row, 'source')) ?? '',
      confidence: confidenceOf(at(row, 'confidence')),
      checkedOn: isoDay(at(row, 'checkedOn')),
    }];
  });
}

/** A real calendar day written `YYYY-MM-DD`, else `null`. */
function isoDay(value: unknown): string | null {
  const t = text(value);
  if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  const y = Number(t.slice(0, 4));
  const m = Number(t.slice(5, 7));
  const d = Number(t.slice(8, 10));
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? t : null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "4 Dec 2026" from "2026-12-04"; `null` for anything that is not a real day. */
export function shortDate(value: string | null): string | null {
  const day = isoDay(value);
  if (!day) return null;
  return `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
}

/** The line a requirement card shows about when its figures were checked. */
export function checkedLabel(checkedOn: string | null): string {
  const day = shortDate(checkedOn);
  return day ? `Checked ${day}` : 'Not yet checked against an official page';
}

/**
 * Split a row's `source` ("Page title, https://...") into a link and a title. A bare link gives `title: null`; a
 * source with no link (a research note) gives `url: null` and its text as the title.
 */
export function sourceParts(source: string): { url: string | null; title: string | null } {
  const match = /https?:\/\/[^\s]+/i.exec(source);
  if (!match) return { url: null, title: text(source) };
  const title = source.slice(0, match.index).replace(/[\s,:;|(]+$/, '').trim();
  return { url: match[0], title: title || null };
}

/** True for a link that can open in a browser (research rows sometimes cite a local brief instead). */
export function isWebLink(value: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(value);
}

/** "ox.ac.uk" from "https://www.ox.ac.uk/admissions": a short label for a source link. */
export function linkHost(url: string): string {
  const match = /^https?:\/\/(?:www\.)?([^/?#]+)/i.exec(url);
  return match?.[1] ?? url;
}

/** One link per site: several official pages on the same host would show as identical labels. */
export function uniqueByHost(urls: readonly string[]): string[] {
  const seen = new Set<string>();
  return urls.filter((url) => {
    if (!isWebLink(url)) return false;
    const host = linkHost(url).toLowerCase();
    if (seen.has(host)) return false;
    seen.add(host);
    return true;
  });
}

/**
 * Research notes sometimes end with a line for the fact checkers ("not re-read on 2026-11-27"). Learners do not need
 * those sentences, so drop any that mention re-reading, re-checking or carry an ISO date. `null` when nothing is left.
 */
export function learnerText(value: string | null): string | null {
  if (!value) return null;
  const sentences = value.split(/(?<=[.!?])\s+/);
  const kept = sentences.map((s) => s.trim()).filter((s) => s && !/\bre-?(?:read|check|verif)|\b\d{4}-\d{2}-\d{2}\b/i.test(s));
  return kept.length > 0 ? kept.join(' ') : null;
}

/* ------------------------------------------------------------------ Canada CLB */

export const FOUR_SKILLS = ['listening', 'reading', 'writing', 'speaking'] as const;
export type FourSkill = (typeof FOUR_SKILLS)[number];

export interface ClbRow {
  clb: number;
  listening: number;
  reading: number;
  writing: number;
  speaking: number;
}

/** CLB rows, highest level first. Rows missing any skill are dropped. */
export function clbRows(source: unknown = FACTS): ClbRow[] {
  return list(at(source, 'clb'))
    .flatMap((row) => {
      const clb = num(at(row, 'clb'));
      const listening = num(at(row, 'listening'));
      const reading = num(at(row, 'reading'));
      const writing = num(at(row, 'writing'));
      const speaking = num(at(row, 'speaking'));
      if (clb === null || listening === null || reading === null || writing === null || speaking === null) return [];
      return [{ clb, listening, reading, writing, speaking }];
    })
    .sort((a, b) => b.clb - a.clb);
}

export function clbNote(source: unknown = FACTS): string | null {
  return text(at(source, 'clbNote'));
}

export function clbSources(source: unknown = FACTS): string[] {
  return texts(at(source, 'clbSources'));
}

/* ------------------------------------------------------------------ CEFR */

export interface CefrRow {
  cefr: string;
  min: number;
  max: number;
  note: string;
}

/** CEFR bands, highest first. */
export function cefrRows(source: unknown = FACTS): CefrRow[] {
  return list(at(source, 'cefr'))
    .flatMap((row) => {
      const cefr = text(at(row, 'cefr'));
      const min = num(at(row, 'bands', 'min'));
      const max = num(at(row, 'bands', 'max'));
      if (!cefr || min === null || max === null) return [];
      return [{ cefr, min, max, note: text(at(row, 'note')) ?? '' }];
    })
    .sort((a, b) => b.min - a.min);
}

export function cefrNote(source: unknown = FACTS): string | null {
  return text(at(source, 'cefrNote'));
}

export function cefrSource(source: unknown = FACTS): string | null {
  return text(at(source, 'cefrSource'));
}

/** The CEFR level for an overall band, using the table's ranges (approximate). */
export function cefrFor(band: number, rows: readonly CefrRow[]): CefrRow | null {
  if (!Number.isFinite(band)) return null;
  return rows.find((row) => band >= row.min && band <= row.max) ?? null;
}

export interface UkviCutoff {
  level: string;
  band: number;
}

/** UK visa per-skill cut-offs (B1 4.0, B2 5.5, C1 7.0), lowest level first. */
export function ukviCutoffs(source: unknown = FACTS): UkviCutoff[] {
  const raw = at(source, 'delivery', 'ukvi', 'cefrCutoffsPerSkill');
  if (!isDict(raw)) return [];
  return Object.entries(raw)
    .flatMap(([level, value]) => {
      const band = num(value);
      return band !== null ? [{ level, band }] : [];
    })
    .sort((a, b) => a.band - b.band);
}

/* ------------------------------------------------------------------ Australia */

export interface AustraliaLevel {
  level: string;
  requirement: string;
  points: number | null;
  confidence: Confidence;
}

export function australiaLevels(source: unknown = FACTS): AustraliaLevel[] {
  return list(at(source, 'australiaLevels')).flatMap((row) => {
    const level = text(at(row, 'level'));
    const requirement = text(at(row, 'requirement'));
    if (!level || !requirement) return [];
    return [{ level, requirement, points: num(at(row, 'points')), confidence: confidenceOf(at(row, 'confidence')) }];
  });
}

export function australiaNote(source: unknown = FACTS): string | null {
  return text(at(source, 'australiaNote'));
}

/* ------------------------------------------------------------------ test day */

export function testDayFacts(source: unknown = FACTS): string[] {
  return texts(at(source, 'testDay'));
}

export interface SectionMinutes {
  listening: number;
  reading: number;
  writing: number;
  speaking: readonly [number, number];
  /** Minutes at the end of Listening to check typed answers (computer test). */
  listeningCheck: number;
}

const DEFAULT_MINUTES: SectionMinutes = { listening: 30, reading: 60, writing: 60, speaking: [11, 14], listeningCheck: 2 };

/** Section lengths from facts.json, falling back to the published format for anything missing. */
export function sectionMinutes(source: unknown = FACTS): SectionMinutes {
  const sections = list(at(source, 'sections'));
  const minutesOf = (id: string): unknown => at(sections.find((s) => at(s, 'id') === id), 'durationMinutes');
  const minutes = (id: 'listening' | 'reading' | 'writing') => {
    const value = num(minutesOf(id));
    return value !== null && value > 0 ? value : DEFAULT_MINUTES[id];
  };
  const speakingRaw = minutesOf('speaking');
  let speaking = DEFAULT_MINUTES.speaking;
  if (Array.isArray(speakingRaw)) {
    const low = num(speakingRaw[0]);
    const high = num(speakingRaw[1]);
    if (low !== null && high !== null) speaking = [Math.min(low, high), Math.max(low, high)];
  } else {
    const single = num(speakingRaw);
    if (single !== null) speaking = [single, single];
  }
  return { listening: minutes('listening'), reading: minutes('reading'), writing: minutes('writing'), speaking, listeningCheck: DEFAULT_MINUTES.listeningCheck };
}

export interface ComputerFacts {
  tools: string | null;
  timer: string | null;
  writingEditor: string | null;
  breaks: string | null;
  listening: string | null;
  results: string | null;
}

export function computerFacts(source: unknown = FACTS): ComputerFacts {
  const read = (key: string) => text(at(source, 'delivery', 'computer', key));
  return { tools: read('tools'), timer: read('timer'), writingEditor: read('writingEditor'), breaks: read('breaks'), listening: read('listening'), results: read('results') };
}
