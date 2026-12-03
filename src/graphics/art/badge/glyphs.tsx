import type { ReactElement } from 'react';
import { sparklePath, starPath } from '../shared';

/** Pictograms a badge can show. All are drawn on a 24 x 24 grid in one solid, rounded style. */
export const BADGE_GLYPHS = [
  'flame', 'star', 'book', 'headphones', 'pen', 'mic', 'cards', 'puzzle', 'trophy', 'rocket', 'sun', 'moon', 'target',
  'crown', 'bolt', 'medal', 'compass', 'mountain', 'heart', 'clock', 'gamepad', 'shield', 'sparkles', 'calendar',
  'graduation',
] as const;
export type BadgeGlyph = (typeof BADGE_GLYPHS)[number];

/** Unknown glyph names fall back to the star. */
export function resolveGlyph(name: string): BadgeGlyph {
  return (BADGE_GLYPHS as readonly string[]).includes(name) ? (name as BadgeGlyph) : 'star';
}

interface Tone {
  /** Main fill. */
  m: string;
  /** Colour for details cut into the main shape (matches the disc behind the glyph). */
  c: string;
}

/** Solid shape with a thin same-colour stroke, which rounds every corner so the set feels soft and consistent. */
const solid = (fill: string) => ({ fill, stroke: fill, strokeWidth: 0.9, strokeLinejoin: 'round' }) as const;

const line = (stroke: string, width: number) =>
  ({ fill: 'none', stroke, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round' }) as const;

const DRAW: Record<BadgeGlyph, (t: Tone) => ReactElement> = {
  flame: ({ m, c }) => (
    <>
      <path d="M12.6 2.2c.7 3-.9 4.7-2.6 6.5C8.2 10.6 6 12.6 6 15.6a6 6 0 0 0 12 0c0-2.3-.9-4.2-2.3-5.7-.2 1.4-.9 2.3-1.8 2.7.5-3.7-.5-7.6-1.3-10.4Z" {...solid(m)} />
      <path d="M12 13.6c-1.5 1.4-2.3 2.5-2.3 3.8a2.3 2.3 0 0 0 4.6 0c0-1.3-.8-2.4-2.3-3.8Z" fill={c} />
    </>
  ),
  star: ({ m }) => <path d={starPath(12, 12.6, 9.6, 4.5)} {...solid(m)} />,
  book: ({ m, c }) => (
    <>
      <path d="M2.8 6.4c3.1-1.5 6.2-1.3 9.2.6 3-1.9 6.1-2.1 9.2-.6v12c-3.1-1.4-6.2-1.2-9.2.7-3-1.9-6.1-2.1-9.2-.7Z" {...solid(m)} />
      <path d="M12 7.6v11" {...line(c, 1.6)} />
      <path d="M5.6 9.6c1.3-.3 2.5-.2 3.7.2M5.6 12.8c1.3-.3 2.5-.2 3.7.2M14.7 9.8c1.2-.4 2.4-.5 3.7-.2M14.7 13c1.2-.4 2.4-.5 3.7-.2" {...line(c, 1.3)} />
    </>
  ),
  headphones: ({ m }) => (
    <>
      <path d="M4.6 14.4v-1.9a7.4 7.4 0 0 1 14.8 0v1.9" {...line(m, 2.4)} />
      <rect x={2.8} y={12.8} width={5.2} height={8} rx={2.5} {...solid(m)} />
      <rect x={16} y={12.8} width={5.2} height={8} rx={2.5} {...solid(m)} />
    </>
  ),
  pen: ({ m, c }) => (
    <>
      <path d="M3.4 20.6 4.8 15 15.4 4.4a2.9 2.9 0 0 1 4.2 4.2L9 19.2Z" {...solid(m)} />
      <path d="M13.6 6.4 17.6 10.4" {...line(c, 1.5)} />
      <path d="M4.3 17.6 6.4 19.7" {...line(c, 1.3)} />
    </>
  ),
  mic: ({ m }) => (
    <>
      <rect x={8.6} y={2.6} width={6.8} height={11.6} rx={3.4} {...solid(m)} />
      <path d="M5.6 11.6a6.4 6.4 0 0 0 12.8 0M12 18v3M8.6 21.2h6.8" {...line(m, 2.2)} />
    </>
  ),
  cards: ({ m, c }) => (
    <>
      <rect x={3.4} y={5.2} width={10.6} height={14.4} rx={2.4} {...solid(m)} opacity={0.6} transform="rotate(-12 8.7 12.4)" />
      <rect x={9.4} y={4.6} width={11} height={15} rx={2.4} {...solid(m)} transform="rotate(8 14.9 12.1)" />
      <path d="M12.9 9.6h4.4M12.5 12.6h3" {...line(c, 1.5)} transform="rotate(8 14.9 12.1)" />
    </>
  ),
  puzzle: ({ m, c }) => (
    <>
      <path d="M4.6 8.6H8.8a2.8 2.8 0 1 1 5.4 0h4.2v4.2a2.8 2.8 0 1 1 0 5.4v3H4.6Z" {...solid(m)} />
      <circle cx={4.6} cy={14.9} r={2.3} fill={c} />
      <circle cx={11.5} cy={21.2} r={2.3} fill={c} />
    </>
  ),
  trophy: ({ m, c }) => (
    <>
      <path d="M7 5.2H4v1.6a3.6 3.6 0 0 0 3.4 3.6M17 5.2h3v1.6a3.6 3.6 0 0 1-3.4 3.6" {...line(m, 1.9)} />
      <path d="M6.8 3.4h10.4v5.8a5.2 5.2 0 0 1-10.4 0Z" {...solid(m)} />
      <path d="M12 14v3.4" {...line(m, 2.4)} />
      <path d="M7.6 21v-1a2.4 2.4 0 0 1 2.4-2.4h4a2.4 2.4 0 0 1 2.4 2.4v1Z" {...solid(m)} />
      <path d={starPath(12, 8, 2.5, 1.2)} fill={c} stroke={c} strokeWidth={0.4} strokeLinejoin="round" />
    </>
  ),
  rocket: ({ m, c }) => (
    <>
      <path d="M12 1.8c3.1 2.5 4.6 5.8 4.6 9.6v4.8H7.4v-4.8c0-3.8 1.5-7.1 4.6-9.6Z" {...solid(m)} />
      <path d="M7.4 12.2 4 16v3.2l3.4-1.6ZM16.6 12.2 20 16v3.2l-3.4-1.6Z" {...solid(m)} opacity={0.75} />
      <path d="M9.8 18h4.4c0 2-1 3.5-2.2 4.4-1.2-.9-2.2-2.4-2.2-4.4Z" {...solid(m)} opacity={0.75} />
      <circle cx={12} cy={9.4} r={2.1} fill={c} />
    </>
  ),
  sun: ({ m }) => (
    <>
      <circle cx={12} cy={12} r={4.7} {...solid(m)} />
      <path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.4 5.4l1.4 1.4M17.2 17.2l1.4 1.4M18.6 5.4l-1.4 1.4M6.8 17.2l-1.4 1.4" {...line(m, 2.2)} />
    </>
  ),
  moon: ({ m }) => (
    <>
      <path d="M14.6 3.2A9 9 0 1 0 20.8 15.6 7.6 7.6 0 0 1 14.6 3.2Z" {...solid(m)} />
      <path d={sparklePath(18.2, 6.4, 3)} {...solid(m)} />
    </>
  ),
  target: ({ m }) => (
    <>
      <circle cx={12} cy={12} r={8.6} {...line(m, 2.3)} />
      <circle cx={12} cy={12} r={4.6} {...line(m, 2.1)} />
      <circle cx={12} cy={12} r={1.7} {...solid(m)} />
    </>
  ),
  crown: ({ m, c }) => (
    <>
      <path d="M3 8.2 7.4 12 12 5.2 16.6 12 21 8.2 19.4 17H4.6Z" {...solid(m)} />
      <rect x={4.4} y={18.4} width={15.2} height={2.6} rx={1.3} {...solid(m)} />
      <circle cx={12} cy={13.2} r={1.5} fill={c} />
      <circle cx={7.8} cy={14.4} r={1} fill={c} />
      <circle cx={16.2} cy={14.4} r={1} fill={c} />
    </>
  ),
  bolt: ({ m }) => <path d="M13.8 2 5.2 13.4h5.4L9.6 22l9.2-12.2h-5.6Z" {...solid(m)} />,
  medal: ({ m, c }) => (
    <>
      <path d="M6.6 2.4h3.8L12 5.6l1.6-3.2h3.8L14 10h-4Z" {...solid(m)} opacity={0.75} />
      <circle cx={12} cy={15} r={6.2} {...solid(m)} />
      <path d={starPath(12, 15.1, 3.2, 1.5)} fill={c} stroke={c} strokeWidth={0.4} strokeLinejoin="round" />
    </>
  ),
  compass: ({ m }) => (
    <>
      <circle cx={12} cy={12} r={8.8} {...line(m, 2.2)} />
      <path d="M16.2 7.8 13.6 13.6 7.8 16.2 10.4 10.4Z" {...solid(m)} />
    </>
  ),
  mountain: ({ m, c }) => (
    <>
      <path d="M1.8 19.8 9 6.4l4 6.6 2.4-3.4L22.2 19.8Z" {...solid(m)} />
      <path d="M9 6.4 6.7 10.7 8.4 12 10 10.4 11.4 11.6Z" fill={c} stroke={c} strokeWidth={0.5} strokeLinejoin="round" />
    </>
  ),
  heart: ({ m }) => (
    <path d="M12 20.6C5.4 15.9 2.8 12.6 2.8 9A4.9 4.9 0 0 1 12 6.6 4.9 4.9 0 0 1 21.2 9c0 3.6-2.6 6.9-9.2 11.6Z" {...solid(m)} />
  ),
  clock: ({ m, c }) => (
    <>
      <circle cx={12} cy={12} r={9.2} {...solid(m)} />
      <path d="M12 6.6V12l3.6 2.2" {...line(c, 2.1)} />
    </>
  ),
  gamepad: ({ m, c }) => (
    <>
      <path d="M7.4 7h9.2a5.2 5.2 0 0 1 5.2 5.2c0 2.8-.8 5.4-2.9 5.4-1.7 0-2.4-1.7-3.8-2.6H8.9c-1.4.9-2.1 2.6-3.8 2.6-2.1 0-2.9-2.6-2.9-5.4A5.2 5.2 0 0 1 7.4 7Z" {...solid(m)} />
      <path d="M8 9.6v3.6M6.2 11.4h3.6" {...line(c, 1.6)} />
      <circle cx={15.2} cy={12.6} r={1.1} fill={c} />
      <circle cx={17.4} cy={10.2} r={1.1} fill={c} />
    </>
  ),
  shield: ({ m, c }) => (
    <>
      <path d="M12 2.4 19.8 5.2v6.2c0 4.7-3.1 8.4-7.8 10.4-4.7-2-7.8-5.7-7.8-10.4V5.2Z" {...solid(m)} />
      <path d="M8.4 11.8 11 14.6 15.8 9.2" {...line(c, 2.1)} />
    </>
  ),
  sparkles: ({ m }) => (
    <>
      <path d={sparklePath(10, 13.4, 8)} {...solid(m)} />
      <path d={sparklePath(18.6, 5.8, 3.8)} {...solid(m)} />
      <path d={sparklePath(19, 19, 2.6)} {...solid(m)} opacity={0.75} />
    </>
  ),
  calendar: ({ m, c }) => (
    <>
      <rect x={3.2} y={4.8} width={17.6} height={16.2} rx={3.4} {...solid(m)} />
      <path d="M8 2.6v3.6M16 2.6v3.6" {...line(m, 2.4)} />
      <path d="M3.6 9.8h16.8" {...line(c, 1.5)} />
      <path d="M8.2 15.2 10.8 17.8 15.8 12.6" {...line(c, 2)} />
    </>
  ),
  graduation: ({ m }) => (
    <>
      <path d="M12 3.6 22.4 8.8 12 14 1.6 8.8Z" {...solid(m)} />
      <path d="M6 12.6v4.2c1.7 1.7 3.7 2.6 6 2.6s4.3-.9 6-2.6v-4.2l-6 3Z" {...solid(m)} opacity={0.8} />
      <path d="M21 9.6v5.2" {...line(m, 1.6)} />
      <circle cx={21} cy={16.2} r={1.4} {...solid(m)} />
    </>
  ),
};

interface GlyphProps {
  name: string;
  main: string;
  cut: string;
}

/** A badge pictogram on the 24-unit grid (the caller positions and scales it). */
export function Glyph({ name, main, cut }: GlyphProps) {
  const draw = DRAW[resolveGlyph(name)];
  return <g>{draw({ m: main, c: cut })}</g>;
}
