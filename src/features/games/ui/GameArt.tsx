/**
 * Card art for each game: a skill-gradient sky with one chunky motif and Nimbus, in the art module's style
 * (round shapes, one outline weight, soft highlights). Decorative. Colours come from the surrounding skill scope.
 */
import { memo, useId, type ReactNode } from 'react';
import { NimbusFigure, type MascotMood } from '@/graphics/art';
import { cx, skillScopeClass } from '@/ui';
import { gameById, type GameId } from '../meta';

const INK = 'rgb(30 27 75 / 0.55)';
const PAPER = '#ffffff';
const GOLD = '#fbbf24';
const GOLD_DEEP = '#f59e0b';
const RED = '#f43f5e';
const GREEN = '#34d399';

function Tile({ x, y, ch, rot = 0, fill = PAPER, size = 26 }: { x: number; y: number; ch: string; rot?: number; fill?: string; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect x={-size / 2} y={-size / 2 + 3} width={size} height={size} rx={7} fill={INK} opacity={0.35} />
      <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={7} fill={fill} stroke={INK} strokeWidth={1.6} />
      <text x={0} y={size * 0.2} textAnchor="middle" fontFamily="Plus Jakarta Sans Variable, sans-serif" fontWeight={800} fontSize={size * 0.55} fill="#1e1b4b">
        {ch}
      </text>
    </g>
  );
}

function Lines({ x, y, w, n = 3, gap = 7, color = INK }: { x: number; y: number; w: number; n?: number; gap?: number; color?: string }) {
  return (
    <g stroke={color} strokeWidth={3} strokeLinecap="round" opacity={0.5}>
      {Array.from({ length: n }, (_, i) => <line key={i} x1={x} y1={y + i * gap} x2={x + w * (i === n - 1 ? 0.6 : 1)} y2={y + i * gap} />)}
    </g>
  );
}

function Drop({ x, y, s = 1, fill = '#7dd3fc' }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 -9 C 4 -3 7 0 7 4 A 7 7 0 0 1 -7 4 C -7 0 -4 -3 0 -9 Z"
      fill={fill}
      stroke={INK}
      strokeWidth={1.4}
    />
  );
}

function Star({ x, y, r = 9, fill = GOLD }: { x: number; y: number; r?: number; fill?: string }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return <polygon points={pts} fill={fill} stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />;
}

const MOTIFS: Record<GameId, { mood: MascotMood; nimbus: string; draw: () => ReactNode }> = {
  'word-match': {
    mood: 'wink',
    nimbus: 'translate(104 60) scale(0.42)',
    draw: () => (
      <>
        <g transform="translate(34 64) rotate(-10)">
          <rect x={-22} y={-28} width={44} height={56} rx={9} fill={INK} opacity={0.3} transform="translate(0 4)" />
          <rect x={-22} y={-28} width={44} height={56} rx={9} fill={PAPER} stroke={INK} strokeWidth={1.6} />
          <text x={0} y={6} textAnchor="middle" fontFamily="Plus Jakarta Sans Variable, sans-serif" fontWeight={800} fontSize={20} fill="#1e1b4b">Aa</text>
        </g>
        <g transform="translate(74 58) rotate(8)">
          <rect x={-22} y={-28} width={44} height={56} rx={9} fill={INK} opacity={0.3} transform="translate(0 4)" />
          <rect x={-22} y={-28} width={44} height={56} rx={9} fill={GOLD} stroke={INK} strokeWidth={1.6} />
          <Lines x={-13} y={-10} w={26} n={3} gap={8} />
        </g>
        <Star x={56} y={22} r={7} fill={PAPER} />
      </>
    ),
  },
  'synonym-sprint': {
    mood: 'wow',
    nimbus: 'translate(100 58) scale(0.44)',
    draw: () => (
      <>
        <path d="M58 14 L34 62 L52 62 L42 104 L76 50 L57 50 L68 14 Z" fill={GOLD} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
        <path d="M58 14 L50 30 L62 30 Z" fill={PAPER} opacity={0.6} />
        <g stroke={PAPER} strokeWidth={3} strokeLinecap="round" opacity={0.7}>
          <line x1={10} y1={40} x2={26} y2={40} />
          <line x1={6} y1={56} x2={26} y2={56} />
          <line x1={12} y1={72} x2={28} y2={72} />
        </g>
      </>
    ),
  },
  'spelling-bee': {
    mood: 'listen',
    nimbus: 'translate(98 60) scale(0.44)',
    draw: () => (
      <>
        <g transform="translate(46 56)">
          <ellipse cx={-6} cy={-16} rx={12} ry={9} fill={PAPER} opacity={0.85} stroke={INK} strokeWidth={1.4} transform="rotate(-25 -6 -16)" />
          <ellipse cx={8} cy={-17} rx={12} ry={9} fill={PAPER} opacity={0.85} stroke={INK} strokeWidth={1.4} transform="rotate(25 8 -17)" />
          <ellipse cx={0} cy={0} rx={24} ry={17} fill={GOLD} stroke={INK} strokeWidth={1.8} />
          <path d="M-8 -16 Q -12 0 -8 16 M4 -17 Q 0 0 4 17" stroke="#1e1b4b" strokeWidth={5} fill="none" opacity={0.85} />
          <circle cx={17} cy={-3} r={2.6} fill="#1e1b4b" />
          <path d="M-24 0 L-32 2 L-24 5 Z" fill="#1e1b4b" />
        </g>
        <Tile x={24} y={98} ch="B" rot={-8} size={22} />
        <Tile x={50} y={100} ch="E" rot={4} size={22} />
        <Tile x={76} y={97} ch="E" rot={-3} size={22} />
      </>
    ),
  },
  'sentence-builder': {
    mood: 'think',
    nimbus: 'translate(106 54) scale(0.4)',
    draw: () => (
      <>
        <g>
          <rect x={14} y={82} width={42} height={20} rx={7} fill={PAPER} stroke={INK} strokeWidth={1.6} />
          <rect x={60} y={82} width={30} height={20} rx={7} fill={GOLD} stroke={INK} strokeWidth={1.6} />
          <rect x={22} y={58} width={34} height={20} rx={7} fill={GOLD} stroke={INK} strokeWidth={1.6} />
          <rect x={60} y={58} width={40} height={20} rx={7} fill={PAPER} stroke={INK} strokeWidth={1.6} />
          <g transform="translate(46 34) rotate(-12)">
            <rect x={-20} y={-10} width={40} height={20} rx={7} fill={PAPER} stroke={INK} strokeWidth={1.6} />
          </g>
          <Lines x={20} y={92} w={28} n={1} />
          <Lines x={66} y={68} w={26} n={1} />
          <Lines x={30} y={68} w={18} n={1} color="#1e1b4b" />
        </g>
      </>
    ),
  },
  'cloud-catcher': {
    mood: 'think',
    nimbus: 'translate(40 12) scale(0.56)',
    draw: () => (
      <>
        <Drop x={52} y={86} s={0.9} />
        <Drop x={74} y={98} s={0.8} />
        <Drop x={94} y={84} s={0.9} />
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <line key={i} x1={20 + i * 26} y1={112} x2={38 + i * 26} y2={112} stroke={PAPER} strokeWidth={4} strokeLinecap="round" opacity={0.85} />
          ))}
        </g>
        <text x={29} y={106} textAnchor="middle" fontFamily="Plus Jakarta Sans Variable, sans-serif" fontWeight={800} fontSize={16} fill={PAPER}>R</text>
        <text x={107} y={106} textAnchor="middle" fontFamily="Plus Jakarta Sans Variable, sans-serif" fontWeight={800} fontSize={16} fill={PAPER}>N</text>
      </>
    ),
  },
  'word-scramble': {
    mood: 'wow',
    nimbus: 'translate(104 62) scale(0.4)',
    draw: () => (
      <>
        <Tile x={26} y={40} ch="W" rot={-14} />
        <Tile x={60} y={28} ch="R" rot={10} fill={GOLD} />
        <Tile x={88} y={46} ch="O" rot={-6} />
        <Tile x={40} y={78} ch="D" rot={12} fill={GOLD} />
        <Tile x={76} y={86} ch="S" rot={-10} />
        <path d="M14 100 q 8 -10 16 0" stroke={PAPER} strokeWidth={2.5} fill="none" strokeLinecap="round" opacity={0.7} />
      </>
    ),
  },
  'collocation-connect': {
    mood: 'happy',
    nimbus: 'translate(104 62) scale(0.4)',
    draw: () => (
      <>
        <path d="M38 34 C 62 34 52 82 80 82" stroke={GOLD} strokeWidth={4} fill="none" strokeLinecap="round" />
        <path d="M38 82 C 58 82 58 58 80 58" stroke={PAPER} strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray="2 7" />
        <rect x={8} y={24} width={34} height={20} rx={10} fill={PAPER} stroke={INK} strokeWidth={1.6} />
        <rect x={8} y={72} width={34} height={20} rx={10} fill={PAPER} stroke={INK} strokeWidth={1.6} />
        <rect x={76} y={48} width={30} height={20} rx={10} fill={PAPER} stroke={INK} strokeWidth={1.6} />
        <rect x={76} y={72} width={30} height={20} rx={10} fill={GOLD} stroke={INK} strokeWidth={1.6} />
        <circle cx={42} cy={34} r={4} fill={GOLD_DEEP} stroke={INK} strokeWidth={1.2} />
        <circle cx={76} cy={82} r={4} fill={GOLD_DEEP} stroke={INK} strokeWidth={1.2} />
      </>
    ),
  },
  'error-hunt': {
    mood: 'think',
    nimbus: 'translate(104 64) scale(0.38)',
    draw: () => (
      <>
        <rect x={10} y={22} width={74} height={34} rx={10} fill={PAPER} stroke={INK} strokeWidth={1.6} />
        <rect x={10} y={66} width={74} height={34} rx={10} fill={PAPER} stroke={INK} strokeWidth={1.6} />
        <Lines x={20} y={34} w={44} n={2} gap={10} />
        <Lines x={20} y={78} w={44} n={2} gap={10} />
        <circle cx={74} cy={39} r={8} fill={GREEN} stroke={INK} strokeWidth={1.3} />
        <path d="M70 39 l3 3 l5 -6" stroke={PAPER} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={74} cy={83} r={8} fill={RED} stroke={INK} strokeWidth={1.3} />
        <path d="M71 80 l6 6 M77 80 l-6 6" stroke={PAPER} strokeWidth={2.4} strokeLinecap="round" />
        <g transform="translate(96 28) rotate(35)">
          <circle cx={0} cy={0} r={13} fill="rgb(255 255 255 / 0.35)" stroke={INK} strokeWidth={3} />
          <rect x={-3} y={13} width={6} height={18} rx={3} fill={GOLD_DEEP} stroke={INK} strokeWidth={1.3} />
        </g>
      </>
    ),
  },
  'daily-challenge': {
    mood: 'cheer',
    nimbus: 'translate(100 58) scale(0.46)',
    draw: () => (
      <>
        <g transform="translate(14 22)">
          <rect x={0} y={4} width={72} height={76} rx={12} fill={INK} opacity={0.3} />
          <rect x={0} y={0} width={72} height={76} rx={12} fill={PAPER} stroke={INK} strokeWidth={1.6} />
          <path d="M0 12 a12 12 0 0 1 12 -12 h48 a12 12 0 0 1 12 12 v10 h-72 Z" fill={RED} stroke={INK} strokeWidth={1.6} />
          <rect x={16} y={-6} width={6} height={14} rx={3} fill="#1e1b4b" />
          <rect x={50} y={-6} width={6} height={14} rx={3} fill="#1e1b4b" />
          <Star x={36} y={50} r={18} />
        </g>
      </>
    ),
  },
};

export interface GameArtProps {
  game: GameId;
  className?: string;
  /** Show Nimbus (default true). */
  nimbus?: boolean;
  /** Fill a box of any shape (crops the edges) instead of keeping the whole 4:3 picture. */
  slice?: boolean;
}

/** 4:3 illustration for a game card or header. Fluid: size it with the parent (`className="w-full"`). */
export const GameArt = memo(function GameArt({ game, className, nimbus = true, slice = false }: GameArtProps) {
  const uid = useId().replace(/:/g, '');
  const motif = MOTIFS[game];
  const scope = skillScopeClass(gameById(game)?.scope);
  return (
    <svg viewBox="0 0 160 120" preserveAspectRatio={slice ? 'xMidYMid slice' : undefined} className={cx('block h-auto', scope, className)} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${uid}sky`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--skill-from)' }} />
          <stop offset="1" style={{ stopColor: 'var(--skill-to)' }} />
        </linearGradient>
        <radialGradient id={`${uid}glow`} cx="0.75" cy="0.2" r="0.7">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.4} />
          <stop offset="1" stopColor="#ffffff" stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width="160" height="120" fill={`url(#${uid}sky)`} />
      <rect width="160" height="120" fill={`url(#${uid}glow)`} />
      <g fill="#ffffff" opacity={0.16}>
        <ellipse cx={30} cy={118} rx={46} ry={16} />
        <ellipse cx={120} cy={122} rx={58} ry={18} />
        <circle cx={140} cy={18} r={3} />
        <circle cx={12} cy={14} r={2} />
        <circle cx={150} cy={44} r={2} />
      </g>
      {motif.draw()}
      {nimbus ? <NimbusFigure mood={motif.mood} uid={`${uid}n`} transform={motif.nimbus} shadow={false} /> : null}
    </svg>
  );
});
