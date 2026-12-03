/**
 * Theme picker cards with a live miniature of the app in each theme: sky, sun or moon, Nimbus's cloud, a card and
 * a button. "Match device" shows both halves, split on the diagonal.
 *
 * The miniatures use fixed palettes copied from the design tokens on purpose: a preview has to show each theme as
 * it really is, whatever theme the page around it is in (semantic tokens would repaint the light preview dark).
 */
import { memo, useId, type ChangeEvent } from 'react';
import { Check } from 'lucide-react';
import { cx } from '@/ui';

export type ThemeChoice = 'system' | 'light' | 'dark';

interface Palette {
  skyTop: string;
  skyBottom: string;
  surface: string;
  line: string;
  ink: string;
  faint: string;
  brand: string;
  brandTo: string;
  cloud: string;
  cloudShade: string;
  orb: string;
}

const LIGHT: Palette = {
  skyTop: '#dfe6ff',
  skyBottom: '#f4f6ff',
  surface: '#ffffff',
  line: '#e1e5f4',
  ink: '#171a2e',
  faint: '#c9d0ea',
  brand: '#7a6bf7',
  brandTo: '#4a3bd1',
  cloud: '#ffffff',
  cloudShade: '#dcd6ff',
  orb: '#ffc531',
};

const DARK: Palette = {
  skyTop: '#131a3d',
  skyBottom: '#0b1020',
  surface: '#141b36',
  line: '#262f58',
  ink: '#eef0ff',
  faint: '#38427c',
  brand: '#8b7dff',
  brandTo: '#5746e0',
  cloud: '#c8c1ff',
  cloudShade: '#8b7dff',
  orb: '#fff3c4',
};

/** One theme's miniature on a 120 x 80 grid. */
function Scene({ p, uid, night }: { p: Palette; uid: string; night: boolean }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.skyTop} />
          <stop offset="1" stopColor={p.skyBottom} />
        </linearGradient>
        <linearGradient id={`${uid}-btn`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p.brand} />
          <stop offset="1" stopColor={p.brandTo} />
        </linearGradient>
      </defs>
      <rect width="120" height="80" fill={`url(#${uid}-sky)`} />
      {night ? (
        <g>
          <circle cx="96" cy="16" r="7" fill={p.orb} />
          <circle cx="99.5" cy="13.5" r="6" fill={p.skyTop} />
          <circle cx="78" cy="10" r="0.9" fill={p.orb} />
          <circle cx="108" cy="30" r="0.8" fill={p.orb} />
          <circle cx="66" cy="20" r="0.7" fill={p.orb} />
        </g>
      ) : (
        <g>
          <circle cx="96" cy="16" r="10" fill={p.orb} opacity="0.25" />
          <circle cx="96" cy="16" r="6.5" fill={p.orb} />
        </g>
      )}
      {/* Nimbus's cloud, with a tiny face. */}
      <g transform="translate(14 8)">
        <path d="M6 20a6 6 0 0 1 2-11.6A8 8 0 0 1 23 6a6.5 6.5 0 0 1 9 6.5A5 5 0 0 1 31 22H8a4 4 0 0 1-2-2Z" fill={p.cloudShade} />
        <path d="M6 18.5a6 6 0 0 1 2-11.1A8 8 0 0 1 23 5a6.5 6.5 0 0 1 9 6.5A5 5 0 0 1 31 20.5H8a4 4 0 0 1-2-2Z" fill={p.cloud} />
        <circle cx="15.5" cy="13" r="1.2" fill="#171a2e" />
        <circle cx="21.5" cy="13" r="1.2" fill="#171a2e" />
        <path d="M16.5 16q2 1.8 4 0" stroke="#171a2e" strokeWidth="1" fill="none" strokeLinecap="round" />
      </g>
      {/* A card with two lines of text and a button. */}
      <rect x="10" y="40" width="100" height="34" rx="7" fill={p.surface} stroke={p.line} strokeWidth="1" />
      <rect x="17" y="47" width="42" height="5" rx="2.5" fill={p.ink} />
      <rect x="17" y="56" width="62" height="3.5" rx="1.75" fill={p.faint} />
      <rect x="17" y="62.5" width="48" height="3.5" rx="1.75" fill={p.faint} />
      <rect x="83" y="56" width="20" height="11" rx="5.5" fill={`url(#${uid}-btn)`} />
    </g>
  );
}

const Preview = memo(function Preview({ choice }: { choice: ThemeChoice }) {
  // React ids carry punctuation that does not belong inside url(#...): keep letters, digits, _ and -.
  const uid = `ts${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="0 0 120 80" className="block h-auto w-full" aria-hidden="true" focusable="false">
      {choice === 'dark' ? <Scene p={DARK} uid={`${uid}d`} night /> : <Scene p={LIGHT} uid={`${uid}l`} night={false} />}
      {choice === 'system' ? (
        <>
          <defs>
            <clipPath id={`${uid}-half`}>
              <path d="M78 0H120V80H38Z" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${uid}-half)`}>
            <Scene p={DARK} uid={`${uid}s`} night />
          </g>
          <path d="M78 0 38 80" stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1.2" />
        </>
      ) : null}
    </svg>
  );
});

export interface ThemeSwatchProps {
  choice: ThemeChoice;
  label: string;
  hint: string;
  name: string;
  checked: boolean;
  onSelect: (choice: ThemeChoice) => void;
}

/** One selectable theme card. A real radio input, so arrow keys move between the three as usual. */
export function ThemeSwatch({ choice, label, hint, name, checked, onSelect }: ThemeSwatchProps) {
  const id = useId();
  return (
    <label
      className={cx(
        'group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border-2 bg-surface text-left transition-[border-color,box-shadow,transform] duration-150',
        'hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand',
        checked ? 'border-brand shadow-glow' : 'border-line hover:border-line-strong',
      )}
    >
      <input
        type="radio"
        name={name}
        value={choice}
        checked={checked}
        aria-describedby={`${id}-hint`}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          if (event.target.checked) onSelect(choice);
        }}
        className="peer sr-only"
      />
      <span className="block border-b border-line/70">
        <Preview choice={choice} />
      </span>
      <span className="flex items-center justify-between gap-2 px-2.5 py-2 sm:px-3 sm:py-2.5">
        <span className="min-w-0">
          <span className="block truncate font-display text-sm font-bold text-ink">{label}</span>
          <span id={`${id}-hint`} className="hidden truncate text-xs text-muted sm:block">
            {hint}
          </span>
        </span>
        <span
          aria-hidden="true"
          className={cx(
            'grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors duration-150',
            checked ? 'border-brand bg-brand text-on-brand' : 'border-line-strong text-transparent',
          )}
        >
          <Check className={cx('size-3 transition-transform duration-150', checked ? 'scale-100' : 'scale-0')} strokeWidth={3.5} />
        </span>
      </span>
    </label>
  );
}
