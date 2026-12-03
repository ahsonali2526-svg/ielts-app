/**
 * `@/shell`: what screens may use from the application shell. (The router itself is imported by App.tsx only:
 * re-exporting it here would make every feature import every other feature.)
 */
export { useChrome } from './chrome';
export type { ChromeOptions, ChromeState } from './chrome';
export { openSearch, closeSearch } from './search/searchStore';
export { Placeholder } from './Placeholder';
export { NAV_ITEMS, activeNavId, navItem } from './nav';
export type { NavId, NavItem } from './nav';
