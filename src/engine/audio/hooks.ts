/**
 * Small hooks shared by the audio components.
 */
import { useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { UNSAFE_LocationContext } from 'react-router';

/**
 * Calls `onChange` when the route's path changes while the component stays mounted (e.g. /listening/a ->
 * /listening/b reuses the same screen). Only the path counts: a screen that keeps state in its search params
 * (`?q=5`, a tab) must not stop a recording that is playing. Works outside a router too (tests, isolated
 * previews): then it never fires. The location context is read directly because `useLocation()` throws outside
 * a router.
 */
export function useRouteChange(onChange: () => void): void {
  const context = useContext(UNSAFE_LocationContext) as { location?: { pathname: string } } | null;
  const key = context?.location ? context.location.pathname : null;
  const first = useRef(key);
  const latest = useLatestRef(onChange);
  useEffect(() => {
    if (key === first.current) return;
    first.current = key;
    latest.current();
  }, [key, latest]);
}

/**
 * The latest value of a prop, for callbacks fired by long-lived objects (sessions, recorders). Updated in a layout
 * effect, so it is current before any event a child's effect could trigger.
 */
export function useLatestRef<T>(value: T): { readonly current: T } {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}

/**
 * Keeps the first array identity for as long as its items stay equal, so a parent that rebuilds the same list on
 * every render (`speakers={set.speakers.map(...)}`) does not tear down a speech session mid-sentence.
 */
export function useStableArray<T>(value: readonly T[], same: (a: T, b: T) => boolean): readonly T[] {
  const ref = useRef(value);
  const previous = ref.current;
  const equal =
    previous === value ||
    (previous.length === value.length &&
      previous.every((item, i) => {
        const other = value[i];
        return other !== undefined && same(item, other);
      }));
  // Idempotent during render: the same input always settles on the same identity.
  if (!equal) ref.current = value;
  return ref.current;
}
