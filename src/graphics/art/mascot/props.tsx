import { C, cls, ref, Sparkle, starPath } from '../shared';
import { Hand, Limb } from './parts';
import type { MascotMood } from './moods';

interface PropLayerProps {
  mood: MascotMood;
  uid: string;
  animated: boolean;
}

function Note({ x, y, fill, scale = 1 }: { x: number; y: number; fill: string; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse rx={3} ry={2.3} transform="rotate(-20)" fill={fill} />
      <path d="M2.4 -0.8V-11.4Q7.4 -10.4 7.6 -5" fill="none" stroke={fill} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Zed({ x, y, s, w, stroke, className }: { x: number; y: number; s: number; w: number; stroke: string; className?: string }) {
  return (
    <path
      d={`M${x} ${y}h${s}l${-s} ${s * 1.1}h${s}`}
      fill="none"
      stroke={stroke}
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    />
  );
}

/** Props that sit behind the body (so the body overlaps them). */
export function PropsBack({ mood }: PropLayerProps) {
  if (mood === 'listen') {
    return (
      <g fill="none" strokeLinecap="round">
        <path d="M12 72C11 34 31 15.5 58 15.5C86 15.5 109 34 108 72" stroke={C.brandDeep} strokeWidth={6.4} />
        <path d="M17 50C22 32 37 20.6 56 19.6" stroke={C.brandLight} strokeWidth={2} opacity={0.9} />
      </g>
    );
  }
  return null;
}

/** Props drawn over the body: things Nimbus holds, wears or emits. */
export function PropsFront({ mood, uid, animated }: PropLayerProps) {
  const a = (name: string) => (animated ? name : undefined);
  switch (mood) {
    case 'cheer':
      return (
        <g>
          <g className={a('c9a-confetti')}>
            <rect x={-3} y={-1.5} width={6} height={3} rx={1.2} transform="translate(21 22) rotate(-32)" fill={C.pink} />
          </g>
          <g className={a('c9a-confetti-2')}>
            <rect x={-3} y={-1.5} width={6} height={3} rx={1.2} transform="translate(98 17) rotate(38)" fill={C.sky} />
          </g>
          <g className={a('c9a-confetti-2')}>
            <rect x={-2.6} y={-1.3} width={5.2} height={2.6} rx={1.1} transform="translate(40 9) rotate(18)" fill={C.brandLight} />
          </g>
          <circle cx={30} cy={31} r={2.1} fill={C.mint} className={a('c9a-confetti')} />
          <circle cx={111} cy={28} r={2.1} fill={C.pink} className={a('c9a-confetti')} />
          <circle cx={84} cy={8} r={1.9} fill={C.mint} className={a('c9a-confetti-2')} />
          <path d={starPath(62, 8, 5.2)} fill={C.sun} className={a('c9a-twinkle')} />
          <path d={starPath(4, 26, 3.4)} fill={C.sun} className={a('c9a-twinkle-2')} />
          <Sparkle x={118} y={8} r={4.4} fill={C.sun} className={a('c9a-twinkle-3')} />
        </g>
      );
    case 'sleep':
      return (
        <g>
          <Zed x={86} y={33} s={6} w={2.4} stroke="var(--art-accent-1)" className={a('c9a-rise')} />
          <Zed x={96} y={18} s={8.5} w={3} stroke="var(--art-accent-2)" className={a('c9a-rise-2')} />
          <Zed x={109} y={1} s={11} w={3.6} stroke="var(--art-accent-3)" className={a('c9a-rise-3')} />
        </g>
      );
    case 'think':
      return (
        <g>
          <Limb d="M97 90Q87 99.5 70.5 91" />
          <g fill={C.cloud} stroke={C.cloudLine} strokeWidth={1.5}>
            <circle cx={92.5} cy={38} r={2.6} />
            <circle cx={99.5} cy={29.4} r={3.6} />
            <circle cx={110} cy={13.5} r={11.6} />
          </g>
          <g className={a('c9a-twinkle')}>
            <path d="M105.6 10.6A4.5 4.5 0 1 1 112 14.4Q110 15.4 110 17.4" fill="none" stroke={C.brand} strokeWidth={2.8} strokeLinecap="round" />
            <circle cx={110} cy={21.2} r={1.7} fill={C.brand} />
          </g>
        </g>
      );
    case 'wow':
      return (
        <g>
          <g fill="none" stroke={C.sun} strokeWidth={3.4} strokeLinecap="round">
            <path d="M27 31L21.5 23" />
            <path d="M55 15.5V6" />
            <path d="M87 27L92.5 19" />
          </g>
          <Sparkle x={108} y={38} r={5} fill={C.pink} className={a('c9a-twinkle')} />
          <Sparkle x={9} y={40} r={3.6} fill={C.sky} className={a('c9a-twinkle-2')} />
        </g>
      );
    case 'sad':
      return (
        <g fill={C.sky}>
          <path d="M40.6 77.4C43.2 81 43.4 84.4 40.6 84.4C37.8 84.4 38 81 40.6 77.4Z" />
          <g className={a('c9a-bob')}>
            <path d="M40 102C43 106.4 43.4 110 40 110C36.6 110 37 106.4 40 102Z" opacity={0.9} />
            <path d="M60 105C63 109.4 63.4 113 60 113C56.6 113 57 109.4 60 105Z" opacity={0.7} />
            <path d="M80 102C83 106.4 83.4 110 80 110C76.6 110 77 106.4 80 102Z" opacity={0.9} />
          </g>
        </g>
      );
    case 'wave':
      return (
        <g fill="none" stroke={C.brandLight} strokeWidth={2.4} strokeLinecap="round" className={a('c9a-twinkle')}>
          <path d="M119 31.5Q122.6 39 120.4 46.5" />
          <path d="M101.5 33.5Q103.5 29 108 27.5" />
        </g>
      );
    case 'wink':
      return (
        <g>
          <Sparkle x={93.5} y={57} r={5.2} fill={C.sun} className={a('c9a-twinkle')} />
          <Sparkle x={101} y={47} r={2.6} fill={C.pink} className={a('c9a-twinkle-2')} />
        </g>
      );
    case 'proud':
      return (
        <g>
          <g transform="translate(2.5 4)">
            <path d="M79.4 96L76.2 108.6L81 106L83.8 110.2L85.4 97Z" fill={C.pink} />
            <path d="M88.6 96L91.8 108.6L87 106L84.2 110.2L82.6 97Z" fill={C.pinkDeep} />
            <circle cx={84} cy={92} r={8.8} fill={C.sunDeep} />
            <circle cx={84} cy={92} r={6.7} fill={C.sun} />
            <path d="M79.4 89.4A5.4 5.4 0 0 1 84 86.6" fill="none" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" opacity={0.8} />
            <path d={starPath(84, 92.2, 4)} fill="#fff" />
          </g>
          <Sparkle x={104} y={30} r={5.2} fill={C.sun} className={a('c9a-twinkle')} />
          <Sparkle x={14} y={38} r={3.8} fill={C.sun} className={a('c9a-twinkle-2')} />
        </g>
      );
    case 'listen':
      return (
        <g>
          <rect x={4} y={60} width={15} height={28} rx={7.5} fill={ref(`${uid}cup`)} />
          <rect x={101} y={60} width={15} height={28} rx={7.5} fill={ref(`${uid}cup`)} />
          <rect x={7.2} y={65} width={4.2} height={12} rx={2.1} fill="#fff" opacity={0.45} />
          <rect x={104.2} y={65} width={4.2} height={12} rx={2.1} fill="#fff" opacity={0.45} />
          <g className={a('c9a-bob')}>
            <Note x={110} y={26} fill={C.pink} />
            <Note x={8} y={34} fill={C.sun} scale={0.85} />
          </g>
        </g>
      );
    case 'read':
      return (
        <g>
          <path d="M29 94Q29 91.4 31.6 91.4H88.4Q91 91.4 91 94V108.4Q91 111 88.4 111H31.6Q29 111 29 108.4Z" fill={C.pink} />
          <path d="M29 104V108.4Q29 111 31.6 111H88.4Q91 111 91 108.4V104Z" fill={C.pinkDeep} opacity={0.55} />
          <g fill={C.paper} stroke={C.paperLine} strokeWidth={1.2} strokeLinejoin="round">
            <path d="M33 92.6Q46.5 87.6 60 92.6V107.4Q46.5 102.6 33 107.4Z" />
            <path d="M87 92.6Q73.5 87.6 60 92.6V107.4Q73.5 102.6 87 107.4Z" />
          </g>
          <g fill="none" stroke={C.paperLine} strokeWidth={1.3} strokeLinecap="round">
            <path d="M38.4 95.6Q46.5 93 54.6 95.4M38.4 99.6Q46.5 97 54.6 99.4" />
            <path d="M65.4 95.4Q73.5 93 81.6 95.6M65.4 99.4Q73.5 97 81.6 99.6" />
          </g>
          <Hand x={30.6} y={100.6} />
          <Hand x={89.4} y={100.6} />
        </g>
      );
    case 'write':
      return (
        <g>
          <g transform="translate(38 101.5) rotate(-6)">
            <rect x={-17.5} y={-9.5} width={35} height={19} rx={3} fill={C.paper} stroke={C.paperLine} strokeWidth={1.3} />
            <path d="M-12.5 -4H2M-12.5 0.4H-3" fill="none" stroke={C.paperLine} strokeWidth={1.4} strokeLinecap="round" />
            <path d="M-12.5 5Q-9.5 2.6 -6.5 5T-0.5 5T5.5 5" fill="none" stroke={C.brand} strokeWidth={1.6} strokeLinecap="round" />
          </g>
          <Hand x={22.6} y={99} />
          <g transform="translate(50.5 102) rotate(-15.5)">
            <path d="M0 0L8 -3.4V3.4Z" fill="#fde2b3" />
            <path d="M0 0L3 -1.3V1.3Z" fill={C.ink} />
            <rect x={8} y={-3.4} width={40} height={6.8} fill={C.sun} />
            <rect x={8} y={0.6} width={40} height={2.8} fill={C.sunDeep} />
            <rect x={48} y={-3.4} width={4} height={6.8} fill={C.brandPale} />
            <path d="M52 -3.4H55.4A3.4 3.4 0 0 1 55.4 3.4H52Z" fill={C.pink} />
          </g>
          <Hand x={83.4} y={93.4} />
        </g>
      );
    case 'speak':
      return (
        <g className={cls(a('c9a-bob-slow'))}>
          <path d="M92 3H116A7.5 7.5 0 0 1 123.5 10.5V21.5A7.5 7.5 0 0 1 116 29H101.5L90.5 37.5L93.4 29H92A7.5 7.5 0 0 1 84.5 21.5V10.5A7.5 7.5 0 0 1 92 3Z" fill={ref(`${uid}bub`)} />
          <path d="M90 9.6Q91.4 7 95 7" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.6} />
          <circle cx={94.6} cy={16} r={2.7} fill="#fff" className={a('c9a-twinkle')} />
          <circle cx={104} cy={16} r={2.7} fill="#fff" className={a('c9a-twinkle-2')} />
          <circle cx={113.4} cy={16} r={2.7} fill="#fff" className={a('c9a-twinkle-3')} />
        </g>
      );
    default:
      return null;
  }
}
