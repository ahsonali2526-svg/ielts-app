import { C } from '../shared';
import { D, DEPTH, T, T2, W } from './tones';

const PIECE_A = 'M5 0H10.5a6 6 0 1 1 11 0H27Q32 0 32 5V10.5a6 6 0 1 1 0 11V27Q32 32 27 32H5Q0 32 0 27V5Q0 0 5 0Z';
const PIECE_B = 'M5 0H27Q32 0 32 5V27Q32 32 27 32H21.5a6 6 0 1 1 -11 0H5Q0 32 0 27V21.5a6 6 0 1 0 0 -11V5Q0 0 5 0Z';

/** Two jigsaw pieces about to click together over a row of sentence blocks. */
export function GrammarEmblem() {
  return (
    <g>
      <g transform="translate(24 42)">
        <path d={PIECE_A} fill={T2} transform={DEPTH} />
        <path d={PIECE_A} fill={W} />
        <path d="M6 9.5V6.5Q6 5 7.5 5H10" fill="none" stroke={T} strokeWidth={2.4} strokeLinecap="round" />
      </g>
      <g transform="translate(64 36) rotate(9)">
        <path d={PIECE_B} fill={C.sunDeep} transform={DEPTH} />
        <path d={PIECE_B} fill={C.sun} />
        <path d="M6 9.5V6.5Q6 5 7.5 5H12" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
      </g>
      <g>
        <rect x={31} y={86} width={16} height={8} rx={4} fill={W} />
        <rect x={50} y={86} width={22} height={8} rx={4} fill={T2} />
        <rect x={75} y={86} width={13} height={8} rx={4} fill={W} opacity={0.75} />
      </g>
    </g>
  );
}

/** Exam clipboard with a ticked checklist and a stopwatch. */
export function MockEmblem() {
  return (
    <g>
      <g transform="rotate(-5 52 62)">
        <rect x={27} y={29} width={50} height={68} rx={7} fill={T2} transform={DEPTH} />
        <rect x={27} y={29} width={50} height={68} rx={7} fill={W} />
        <rect x={41} y={22.5} width={22} height={13} rx={4.5} fill={C.sunDeep} transform="translate(1.2 1.8)" />
        <rect x={41} y={22.5} width={22} height={13} rx={4.5} fill={C.sun} />
        <circle cx={52} cy={28.4} r={2.4} fill={W} />
        <g fill={T}>
          <rect x={34} y={45} width={9} height={9} rx={2.6} />
          <rect x={34} y={59} width={9} height={9} rx={2.6} />
          <rect x={34} y={73} width={9} height={9} rx={2.6} />
        </g>
        <g fill="none" stroke={C.mintDeep} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round">
          <path d="M35.6 49.4L38 52L42.6 46.4" />
          <path d="M35.6 63.4L38 66L42.6 60.4" />
        </g>
        <g fill="none" stroke={T2} strokeWidth={3} strokeLinecap="round">
          <path d="M48 49.5H68" />
          <path d="M48 63.5H64" />
          <path d="M48 77.5H58" />
        </g>
      </g>
      <g transform="translate(83 82)">
        <g transform="translate(1.6 2.4)" fill={D} opacity={0.45}>
          <circle r={19} />
        </g>
        <rect x={-3.6} y={-25.5} width={7.2} height={8} rx={2.4} fill={C.sunDeep} />
        <rect x={-2.6} y={-3} width={5.2} height={7} rx={2} fill={C.sunDeep} transform="rotate(42) translate(0 -20.5)" />
        <circle r={19} fill={C.sun} />
        <path d="M-14.4 -6A15.6 15.6 0 0 1 -5 -14.8" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.7} />
        <circle r={13.6} fill={W} />
        <g stroke={T2} strokeWidth={2} strokeLinecap="round">
          <path d="M0 -10.6V-8.6M10.6 0H8.6M0 10.6V8.6M-10.6 0H-8.6" />
        </g>
        <path d="M0 0V-7.4M0 0L5.4 3.4" fill="none" stroke={D} strokeWidth={2.8} strokeLinecap="round" />
        <circle r={2.2} fill={C.pink} />
      </g>
    </g>
  );
}

const PAD = 'M37 50H83C96 50 103 60 103 72C103 82 99.5 92 92 92C85.5 92 82.5 84.5 76 80.5H44C37.5 84.5 34.5 92 28 92C20.5 92 17 82 17 72C17 60 24 50 37 50Z';

/** A chunky game controller with a lucky die. */
export function GamesEmblem() {
  return (
    <g>
      <g transform="translate(79 37) rotate(14)">
        <rect x={-10} y={-10} width={20} height={20} rx={5.4} fill={T2} transform={DEPTH} />
        <rect x={-10} y={-10} width={20} height={20} rx={5.4} fill={W} />
        <g fill={D}>
          <circle cx={-4.4} cy={-4.4} r={2.1} />
          <circle r={2.1} />
          <circle cx={4.4} cy={4.4} r={2.1} />
        </g>
      </g>
      <g transform="translate(6.6 9) scale(0.89)">
        <path d={PAD} fill={T2} transform="translate(2.2 3.4)" />
        <path d={PAD} fill={W} />
        <path d="M30 57Q33 54.4 38 54.4H56" fill="none" stroke={T} strokeWidth={2.6} strokeLinecap="round" />
        <path d="M36.5 60H43.5V65.5H49V72.5H43.5V78H36.5V72.5H31V65.5H36.5Z" fill={D} stroke={D} strokeWidth={1.6} strokeLinejoin="round" />
        <rect x={53} y={60.4} width={6} height={3.4} rx={1.7} fill={T2} />
        <rect x={61} y={60.4} width={6} height={3.4} rx={1.7} fill={T2} />
        <circle cx={80} cy={60.6} r={4.5} fill={C.sun} />
        <circle cx={88.4} cy={69} r={4.5} fill={C.pink} />
        <circle cx={71.6} cy={69} r={4.5} fill={C.sky} />
        <circle cx={80} cy={77.4} r={4.5} fill={C.mint} />
      </g>
    </g>
  );
}

/** A folded map with a dotted route, a pin and a compass. */
export function GuideEmblem() {
  return (
    <g>
      <path d="M21 42L43 35L65 42L87 35V85L65 92L43 85L21 92Z" fill={D} opacity={0.4} stroke={D} strokeWidth={2} strokeLinejoin="round" transform={DEPTH} />
      <g strokeWidth={2} strokeLinejoin="round">
        <path d="M21 42L43 35V85L21 92Z" fill={W} stroke={W} />
        <path d="M43 35L65 42V92L43 85Z" fill={T} stroke={T} />
        <path d="M65 42L87 35V85L65 92Z" fill={W} stroke={W} />
      </g>
      <path d="M29 78Q34 62 45 67T60 60" fill="none" stroke={D} strokeWidth={2.8} strokeLinecap="round" strokeDasharray="0.1 6.4" />
      <path d="M27 54L33 52M27 61L31 59.8" stroke={T2} strokeWidth={2.4} strokeLinecap="round" />
      <path d="M68 37.5C74.6 37.5 79 42 79 47.6C79 54.6 68 63 68 63C68 63 57 54.6 57 47.6C57 42 61.4 37.5 68 37.5Z" fill={C.pinkDeep} transform="translate(1 1.6)" opacity={0.5} />
      <path d="M68 37.5C74.6 37.5 79 42 79 47.6C79 54.6 68 63 68 63C68 63 57 54.6 57 47.6C57 42 61.4 37.5 68 37.5Z" fill={C.pink} />
      <circle cx={68} cy={47.6} r={4.2} fill={W} />
      <g transform="translate(84 84)">
        <circle r={18} fill={D} opacity={0.45} transform="translate(1.6 2.4)" />
        <circle r={18} fill={C.sun} />
        <path d="M-13.6 -5.6A14.8 14.8 0 0 1 -4.6 -14" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.7} />
        <circle r={12.8} fill={W} />
        <g transform="rotate(32)">
          <path d="M0 -10.4L4 0H-4Z" fill={C.pink} />
          <path d="M0 10.4L4 0H-4Z" fill={T2} />
        </g>
        <circle r={1.9} fill={W} />
      </g>
    </g>
  );
}
