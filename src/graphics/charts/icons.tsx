/**
 * Hand-drawn pictograms on a 24 x 24 grid, one stroke weight, round caps and joins, so every icon in a process
 * diagram or on a map belongs to the same family. Each entry is one path `d` (several sub-paths are fine);
 * a sub-path such as "M12 12h.01" draws a dot.
 */
import type { MapPointIconKey, ProcessIconKey } from './types';

export const PROCESS_ICON_PATHS: Record<ProcessIconKey, string> = {
  leaf: 'M5 19C5 11 11 5 19 5c0 8-6 14-14 14Z M5 19l8.5-8.5',
  seed: 'M12 21c-3.3 0-6-2.9-6-6.5C6 10 9 5.5 12 3c3 2.5 6 7 6 11.5 0 3.6-2.7 6.5-6 6.5Z M12 21v-7.5',
  sprout: 'M12 21v-9 M12 14.5c0-3.6-2.5-5.8-6.5-5.8 0 3.6 2.5 5.8 6.5 5.8Z M12 11.5c0-3.6 2.5-5.8 6.5-5.8 0 3.6-2.5 5.8-6.5 5.8Z M7.5 21h9',
  flower: 'M12 13a4.5 4.5 0 0 0 4.5-4.5v-4L14.2 6.6 12 4 9.8 6.6 7.5 4.5v4A4.5 4.5 0 0 0 12 13Z M12 13v8 M12 18.5c0-2.3 1.8-3.7 4.5-3.7 0 2.3-1.8 3.7-4.5 3.7Z',
  tree: 'M12 3a6 6 0 0 1 6 6c0 3.3-2.7 6-6 6s-6-2.7-6-6a6 6 0 0 1 6-6Z M12 9.5V21 M12 13l2.6-2.6 M8.5 21h7',
  water: 'M12 3.5c3.2 3.6 5.5 6.6 5.5 10a5.5 5.5 0 0 1-11 0c0-3.4 2.3-6.4 5.5-10Z M9.3 14.2A2.8 2.8 0 0 0 12 17',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M12 2.5v2 M12 19.5v2 M2.5 12h2 M19.5 12h2 M5.3 5.3l1.4 1.4 M17.3 17.3l1.4 1.4 M5.3 18.7l1.4-1.4 M17.3 6.7l1.4-1.4',
  cloud: 'M7 18.5h10.5a4.5 4.5 0 0 0-.5-8.97 5.5 5.5 0 0 0-10.6 1.01A4 4 0 0 0 7 18.5Z',
  rain: 'M7 15h10a4 4 0 0 0 .3-7.99A5.5 5.5 0 0 0 6.6 8.1 3.5 3.5 0 0 0 7 15Z M8.5 18l-1 2.5 M12.5 18l-1 2.5 M16.5 18l-1 2.5',
  snow: 'M12 3v18 M4.2 7.5l15.6 9 M4.2 16.5l15.6-9 M9.7 4.6 12 6.9l2.3-2.3 M9.7 19.4 12 17.1l2.3 2.3',
  fire: 'M12 2.5c.6 3.5 5.5 6 5.5 12a5.5 5.5 0 0 1-11 0c0-2.4 1-4.2 2.4-5.5.2 1.9 1 3 2 3.4-.6-3.6.2-7.2 1.1-9.9Z',
  factory: 'M3 21h18V4h-4v10.4L13 12v3l-5-3v3l-5-3v9Z M7 18h2 M12 18h2',
  truck: 'M2 6.5h11v10H2Z M13 9.5h4.2L21 13v3.5h-8 M6.5 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z M17 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  ship: 'M3 13.5h18l-2.4 6H5.4L3 13.5Z M7 13.5V9h10v4.5 M10.5 9V5h3v4',
  box: 'M12 3l8 4v10l-8 4-8-4V7l8-4Z M4 7l8 4 8-4 M12 11v10',
  bottle: 'M10 2.5h4v3.2l2.2 3.3c.5.8.8 1.6.8 2.5v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-8c0-.9.3-1.7.8-2.5L10 5.7V2.5Z M7 14.5h10',
  gear: 'M12 5.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z M12 5.5V3 M16.6 7.4l1.8-1.8 M18.5 12H21 M16.6 16.6l1.8 1.8 M12 18.5V21 M7.4 16.6l-1.8 1.8 M5.5 12H3 M7.4 7.4 5.6 5.6',
  filter: 'M3.5 4.5h17l-6.5 8v6l-4 2v-8l-6.5-8Z',
  mix: 'M3.5 11h17a8.5 8.5 0 0 1-17 0Z M13.5 11l5-8 M8 7.5a2.5 2.5 0 0 1 4-1.2 M12.2 4.4v2h-2',
  cut: 'M6 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z M6 14a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z M8.1 8.9 20 17.5 M8.1 15.1 20 6.5',
  grind: 'M5 11.5h14V13a7 7 0 0 1-14 0v-1.5Z M9 20v1.5h6V20 M13.2 11.5l5.3-8.3 2 1.3-4.6 7 M8.5 14.5h.01 M11.5 16h.01',
  heat: 'M7 4c-1.5 2 1.5 3.5 0 5.5s1.5 3.5 0 5.5 M12 4c-1.5 2 1.5 3.5 0 5.5s1.5 3.5 0 5.5 M17 4c-1.5 2 1.5 3.5 0 5.5s1.5 3.5 0 5.5 M4 19.5h16',
  cool: 'M8 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0Z M10 17v-5 M18 5v8 M15.5 10.5 18 13l2.5-2.5',
  dry: 'M3 8h10a2.5 2.5 0 1 0-2.5-2.5 M3 12h15a2.5 2.5 0 1 1-2.5 2.5 M3 16h7a2 2 0 1 1-2 2',
  press: 'M5 3h14 M12 3v5 M6 8h12v3H6Z M8 15.5h8v3H8Z M4 21h16 M12 12.5v1.5',
  store: 'M3 21V9l9-5 9 5v12 M7 21v-8h10v8 M7 17h10 M2 21h20',
  shop: 'M4 10.5v10h16v-10 M3 6l1.5-2.5h15L21 6v1.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V6Z M9.5 20.5V15h5v5.5',
  home: 'M3.5 11.5 12 4l8.5 7.5 M5.5 10v10.5h13V10 M10 20.5v-6h4v6',
  recycle: 'M4.5 12a7.5 7.5 0 0 1 13-5.1L19.5 9 M19.5 4.5V9H15 M19.5 12a7.5 7.5 0 0 1-13 5.1L4.5 15 M4.5 19.5V15H9',
  bin: 'M4 6.5h16 M9 6.5V4h6v2.5 M6 6.5l1 14h10l1-14 M10 10.5v6 M14 10.5v6',
  egg: 'M12 3c3.2 0 6.5 5 6.5 10a6.5 6.5 0 0 1-13 0c0-5 3.3-10 6.5-10Z',
  insect: 'M12 8.5c2.5 0 4 2.2 4 5.7s-1.5 6.3-4 6.3-4-2.8-4-6.3 1.5-5.7 4-5.7Z M10 8.7a2 2 0 0 1 4 0 M10.6 6.6 9 4 M13.4 6.6 15 4 M8.2 11.5 5 9.5 M8 14.5H4.5 M8.5 17.5l-3 2 M15.8 11.5l3.2-2 M16 14.5h3.5 M15.5 17.5l3 2',
  fish: 'M21 12c-2-3.5-4.8-5.5-8-5.5S7.5 8.5 6 12c1.5 3.5 3.8 5.5 7 5.5s6-2 8-5.5Z M6 12 2.5 8v8L6 12Z M16.5 10.8h.01',
  bird: 'M19.4 8a3 3 0 0 0-5.9-.3C9 8 5.5 11.5 4.5 16.5L3 19h8.5c4.5 0 7.9-3.4 7.9-8V8Z M19.4 8 22 9l-2.6 1 M9 19v2.5 M13 18.8v2.7 M16.4 7.6h.01',
  person: 'M12 3.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z M5 20.5c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5',
  power: 'M13 2.5 5 13.5h6l-1 8 8-11h-6l1-8Z',
  pipe: 'M3 6h9a6 6 0 0 1 6 6v9 M3 11h9a1 1 0 0 1 1 1v9 M3 4.5v8 M11.5 21h8',
  tank: 'M5 7c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3Z M5 7v10c0 1.7 3.1 3 7 3s7-1.3 7-3V7 M7 19.6V22 M17 19.6V22 M5 13.5c2.3-1 4.7 1 7 0s4.7-1 7 0',
  sort: 'M4 6h9 M4 11h7 M4 16h5 M17 5v14 M14 16l3 3 3-3',
  pack: 'M4 8h16v12.5H4Z M4 8l2-4h12l2 4 M12 4v8.5 M14.5 16.5h2.5',
  check: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M8 12.5l2.8 2.8 5.7-5.8',
};

export const MAP_ICON_PATHS: Record<MapPointIconKey, string> = {
  tree: 'M12 3l5.5 8h-3l4 6h-13l4-6h-3L12 3Z M12 17v4',
  entrance: 'M13 3.5h6v17h-6 M3.5 12H14 M10.5 8.5 14 12l-3.5 3.5',
  bridge: 'M2 9h20 M2.5 9v9 M21.5 9v9 M5.5 18a6.5 6.5 0 0 1 13 0 M8 9v3.8 M12 9v2.5 M16 9v3.8',
  fountain: 'M4 15h16l-2 5.5H6L4 15Z M12 15V6.5 M12 6.5c-1.2-2.2-3.6-2.2-4.8 0 M12 6.5c1.2-2.2 3.6-2.2 4.8 0',
  'bus-stop': 'M6 3.5h12a2 2 0 0 1 2 2V17H4V5.5a2 2 0 0 1 2-2Z M4 11h16 M7.5 14.2h.01 M16.5 14.2h.01 M7 17v3 M17 17v3',
  parking: 'M8.5 20.5v-17h4.7a5 5 0 0 1 0 10H8.5',
  gate: 'M4 21V4.5 M20 21V4.5 M4 9h16 M4 17h16 M8 9v8 M12 9v8 M16 9v8',
  bench: 'M4 8.5h16v4H4Z M3 16h18 M6 12.5V20 M18 12.5V20',
  statue: 'M12 3a2.2 2.2 0 1 0 0 4.4A2.2 2.2 0 0 0 12 3Z M9 14.5V10a3 3 0 0 1 6 0v4.5 M7.5 14.5h9 M8.5 14.5V21 M15.5 14.5V21 M5.5 21h13',
  playground: 'M3 21 7 4h10l4 17 M9.5 4v9 M14.5 4v9 M8 13h8',
  toilets: 'M2.5 7l2.3 10 2.3-8 2.3 8L11.7 7 M21.5 9.3a4.3 4.3 0 0 0-7.3 2.7 4.3 4.3 0 0 0 7.3 2.7',
  info: 'M12 10.5V19 M12 5.5h.01',
  cafe: 'M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Z M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16 M8 3v3 M12 3v3',
  shop: 'M5 8h14l-1 13H6L5 8Z M9 8V6.5a3 3 0 0 1 6 0V8',
  dock: 'M12 8v13 M12 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z M5 14a7 7 0 0 0 14 0 M8.5 11.5h7',
  tower: 'M9 21l1-12h4l1 12 M8 9h8 M9.5 9V4.5h5V9 M7 21h10',
  tent: 'M3 20 12 4l9 16H3Z M12 11l-3.5 9 M12 11l3.5 9',
  picnic: 'M4 9h16 M7.5 9l-3 11 M16.5 9l3 11 M2.5 14.5h19',
};

/** Unknown icon key: a neutral dot. */
const DOT = 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z';

export function processIconPath(key: string | undefined): string {
  return (key && (PROCESS_ICON_PATHS as Record<string, string>)[key]) || DOT;
}

export function mapIconPath(key: string | undefined): string {
  return (key && (MAP_ICON_PATHS as Record<string, string>)[key]) || DOT;
}

interface GlyphProps {
  d: string;
  /** Top-left corner and edge length of the square the glyph is drawn into. */
  x: number;
  y: number;
  size: number;
  color?: string;
  strokeWidth?: number;
}

/** Draw a 24-grid glyph inside an existing <svg>. The stroke scales with the glyph. */
export function Glyph({ d, x, y, size, color = 'currentColor', strokeWidth = 1.75 }: GlyphProps) {
  const s = size / 24;
  return (
    <path
      d={d}
      transform={`translate(${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}) scale(${Math.round(s * 1000) / 1000})`}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}
