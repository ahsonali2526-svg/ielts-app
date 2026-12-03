import { memo, type ReactElement } from 'react';
import { NimbusFigure, type MascotMood } from './Mascot';
import { C, cloudPath, cls, Sparkle, useUid } from './shared';

export const EMPTY_ART_KINDS = ['no-results', 'no-content', 'all-done', 'offline', 'first-time', 'mistakes-clear'] as const;
export type EmptyArtKind = (typeof EMPTY_ART_KINDS)[number];

interface Spot {
  mood: MascotMood;
  draw: (uid: string, animated: boolean) => ReactElement;
}

const tw = (animated: boolean, name: string) => (animated ? name : undefined);

const SPOTS: Record<EmptyArtKind, Spot> = {
  /* Nimbus puzzling over a magnifying glass */
  'no-results': {
    mood: 'think',
    draw: (_uid, animated) => (
      <g>
        <path d="M164 111L179 128" stroke={C.brandDeep} strokeWidth={10} strokeLinecap="round" />
        <path d="M166 113L177 125.6" stroke={C.brandLight} strokeWidth={3.4} strokeLinecap="round" />
        <circle cx={149} cy={94} r={22} fill="#dff3ff" opacity={0.85} />
        <circle cx={149} cy={94} r={22} fill="none" stroke={C.brandDeep} strokeWidth={7} />
        <circle cx={149} cy={94} r={22} fill="none" stroke={C.brandLight} strokeWidth={2} transform="translate(-1 -1.4)" opacity={0.8} />
        <path d="M136 90A14 14 0 0 1 146.6 80.4" fill="none" stroke="#fff" strokeWidth={3.4} strokeLinecap="round" />
        <g fill="none" stroke={C.sky} strokeWidth={3} strokeLinecap="round" opacity={0.9}>
          <path d="M143 100H155M146 93H152" />
        </g>
        <Sparkle x={176} y={70} r={5} fill={C.sun} className={tw(animated, 'c9a-twinkle')} />
        <Sparkle x={126} y={128} r={3.6} fill={C.pink} className={tw(animated, 'c9a-twinkle-2')} />
      </g>
    ),
  },
  /* an empty box waiting to be filled */
  'no-content': {
    mood: 'wave',
    draw: (_uid, animated) => (
      <g>
        <path d="M122 96L111 84L121 78L131 90Z" fill="#f3c995" stroke="#f3c995" strokeWidth={2} strokeLinejoin="round" />
        <path d="M178 96L189 84L179 78L169 90Z" fill="#e9b677" stroke="#e9b677" strokeWidth={2} strokeLinejoin="round" />
        <path d="M122 96L131 88H169L178 96Z" fill="#a9692f" />
        <rect x={122} y={96} width={56} height={36} rx={4} fill="#c98a4b" transform="translate(0 2.6)" />
        <rect x={122} y={96} width={56} height={36} rx={4} fill="#e3a868" />
        <rect x={146} y={96} width={8} height={15} rx={1.6} fill="#f6dbb4" />
        <path d="M128 124H142" stroke="#c98a4b" strokeWidth={2.6} strokeLinecap="round" />
        <Sparkle x={150} y={68} r={7} fill={C.sun} className={tw(animated, 'c9a-twinkle')} />
        <Sparkle x={168} y={56} r={4} fill={C.sky} className={tw(animated, 'c9a-twinkle-2')} />
        <Sparkle x={134} y={60} r={3.4} fill={C.pink} className={tw(animated, 'c9a-twinkle-3')} />
      </g>
    ),
  },
  /* everything ticked off */
  'all-done': {
    mood: 'proud',
    draw: (uid, animated) => (
      <g>
        <circle cx={150} cy={86} r={27} fill="#0b8a62" transform="translate(0 3)" />
        <circle cx={150} cy={86} r={27} fill={`url(#${uid}mint)`} />
        <path d="M130 78A22 22 0 0 1 144 65.6" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
        <path d="M137.6 86.6L146.4 95.6L163.4 77" fill="none" stroke="#fff" strokeWidth={7.4} strokeLinecap="round" strokeLinejoin="round" />
        <Sparkle x={180} y={54} r={6.4} fill={C.sun} className={tw(animated, 'c9a-twinkle')} />
        <Sparkle x={128} y={124} r={4} fill={C.sun} className={tw(animated, 'c9a-twinkle-2')} />
        <circle cx={182} cy={112} r={3} fill={C.pink} />
        <circle cx={124} cy={52} r={2.6} fill={C.sky} />
      </g>
    ),
  },
  /* no connection */
  offline: {
    mood: 'sad',
    draw: () => (
      <g>
        <g fill="none" stroke="var(--art-mute)" strokeWidth={7.4} strokeLinecap="round">
          <path d="M119 82A44 44 0 0 1 181 82" />
          <path d="M129.6 94A29 29 0 0 1 170.4 94" />
          <path d="M140 106A14.4 14.4 0 0 1 160 106" />
        </g>
        <circle cx={150} cy={119} r={5.6} fill="var(--art-mute)" />
        <path d="M126 62L176 126" stroke="var(--art-blob)" strokeWidth={13} strokeLinecap="round" />
        <path d="M126 62L176 126" stroke={C.pink} strokeWidth={6.4} strokeLinecap="round" />
      </g>
    ),
  },
  /* ready for lift-off */
  'first-time': {
    mood: 'wave',
    draw: (uid, animated) => (
      <g>
        <g transform="rotate(14 152 96)">
          <path d="M146 118H158Q158 131 152 139Q146 131 146 118Z" fill={C.sun} className={tw(animated, 'c9a-flame-core')} />
          <path d="M138 100L127 113V124L139 117ZM166 100L177 113V124L165 117Z" fill={C.pink} stroke={C.pink} strokeWidth={2} strokeLinejoin="round" />
          <path d="M152 50C164 60 168 76 168 92V118H136V92C136 76 140 60 152 50Z" fill="#dfe3ff" transform="translate(1.6 2)" />
          <path d="M152 50C164 60 168 76 168 92V118H136V92C136 76 140 60 152 50Z" fill="#fff" stroke={C.cloudLine} strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M152 50C158.6 55.4 162.6 62.4 165 70H139C141.4 62.4 145.4 55.4 152 50Z" fill={C.pink} />
          <circle cx={152} cy={88} r={9} fill={`url(#${uid}win)`} stroke={C.brandDeep} strokeWidth={3} />
          <path d="M147 86A5.6 5.6 0 0 1 151.4 82.4" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.8} />
          <rect x={136} y={109} width={32} height={5} fill={C.brandPale} />
        </g>
        <path d={cloudPath(112, 126, 38, 18)} fill={C.cloud} stroke={C.cloudLine} strokeWidth={1.2} />
        <path d={cloudPath(146, 130, 30, 14)} fill={C.cloud} stroke={C.cloudLine} strokeWidth={1.2} />
        <Sparkle x={184} y={62} r={5.4} fill={C.sun} className={tw(animated, 'c9a-twinkle')} />
        <Sparkle x={126} y={54} r={3.6} fill={C.sky} className={tw(animated, 'c9a-twinkle-2')} />
      </g>
    ),
  },
  /* the mistakes list is clean */
  'mistakes-clear': {
    mood: 'cheer',
    draw: (uid, animated) => (
      <g>
        <path d="M152 56L180 66V88C180 106 168.6 119 152 126C135.4 119 124 106 124 88V66Z" fill={C.brandDeep} stroke={C.brandDeep} strokeWidth={5} strokeLinejoin="round" transform="translate(0 3)" />
        <path d="M152 56L180 66V88C180 106 168.6 119 152 126C135.4 119 124 106 124 88V66Z" fill={`url(#${uid}win)`} stroke={`url(#${uid}win)`} strokeWidth={5} strokeLinejoin="round" />
        <path d="M131 86V71L142 67" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" opacity={0.55} />
        <path d="M139.6 90L148.4 99L165 81" fill="none" stroke="#fff" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
        <Sparkle x={186} y={52} r={6} fill={C.sun} className={tw(animated, 'c9a-twinkle')} />
        <Sparkle x={184} y={120} r={4} fill={C.pink} className={tw(animated, 'c9a-twinkle-2')} />
        <Sparkle x={126} y={134} r={3.4} fill={C.sun} className={tw(animated, 'c9a-twinkle-3')} />
      </g>
    ),
  },
};

export interface EmptyArtProps {
  kind: EmptyArtKind;
  /** Rendered width in px (default 200); the height is 0.8 of it. */
  size?: number;
  animated?: boolean;
  className?: string;
}

/** Friendly spot illustration for empty, finished and offline states, starring Nimbus. */
export const EmptyArt = memo(function EmptyArt({ kind, size = 200, animated = false, className }: EmptyArtProps) {
  const uid = useUid('e');
  // Unknown kinds (even prototype names such as 'toString') fall back instead of crashing the render.
  const spot = Object.hasOwn(SPOTS, kind) ? SPOTS[kind] : SPOTS['no-content'];
  return (
    <svg viewBox="0 0 200 160" width={size} height={size * 0.8} aria-hidden data-kind={kind} className={cls('c9a-svg', className)}>
      <defs>
        <linearGradient id={`${uid}blob`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--art-blob)" />
          <stop offset="1" stopColor="var(--art-blob-2)" />
        </linearGradient>
        <linearGradient id={`${uid}mint`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#5fe3b1" />
          <stop offset="1" stopColor="#10b981" />
        </linearGradient>
        <linearGradient id={`${uid}win`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor={C.brandLight} />
          <stop offset="1" stopColor={C.brand} />
        </linearGradient>
      </defs>
      <path d="M42 28C74 4 142 8 166 38C190 68 184 122 148 142C112 160 54 154 30 122C8 92 14 50 42 28Z" fill={`url(#${uid}blob)`} />
      <circle cx={24} cy={40} r={4} fill="var(--art-blob)" />
      <circle cx={182} cy={146} r={5} fill="var(--art-blob-2)" />
      <NimbusFigure mood={spot.mood} uid={`${uid}n`} animated={animated} transform="translate(22 36) scale(0.84)" />
      {spot.draw(uid, animated)}
    </svg>
  );
});
