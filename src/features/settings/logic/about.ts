/**
 * Facts for the About card: the app version and the date the exam facts were last checked. Pure readers that
 * never throw on a missing or odd field, so About renders whatever the data files hold.
 */
import { version as packageVersion } from '../../../../package.json';
import facts from '@/data/facts.json';
import { formatDate, isDayKey } from '@/lib/dates';

/** "1.0.0", or '' when the build does not say. */
export function appVersion(source: unknown = packageVersion): string {
  return typeof source === 'string' && /^\d+(\.\d+){0,3}([-+][\w.]+)?$/.test(source.trim()) ? source.trim() : '';
}

/** The `YYYY-MM-DD` the facts file was last verified, or null. */
export function factsVerifiedDay(source: unknown = facts): string | null {
  if (typeof source !== 'object' || source === null || !('lastVerified' in source)) return null;
  const day = (source as { lastVerified: unknown }).lastVerified;
  return typeof day === 'string' && isDayKey(day) ? day : null;
}

/** "27 November 2026", or a gentle fallback. */
export function factsVerifiedText(source: unknown = facts): string {
  const day = factsVerifiedDay(source);
  return day ? formatDate(day, 'long') : 'Date not recorded';
}
