import type { Scope } from './logic/constants';

/** `/mock/<id>` for the full test, `/mock/<id>?scope=reading` for one section. */
export function runnerPath(testId: string, scope: Scope = 'full'): string {
  const base = `/mock/${encodeURIComponent(testId)}`;
  return scope === 'full' ? base : `${base}?scope=${scope}`;
}

export function resultPath(attemptId: string): string {
  return `/mock/result/${encodeURIComponent(attemptId)}`;
}
