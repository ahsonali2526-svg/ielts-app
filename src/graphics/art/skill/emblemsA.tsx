import { C } from '../shared';
import { D, DEPTH, T, T2, W } from './tones';

/** Headphones with an equaliser between the cups and sound waves either side. */
export function ListeningEmblem() {
  const band = 'M31 68V58A29 29 0 0 1 89 58V68';
  return (
    <g>
      <g fill="none" stroke="var(--a-from)" strokeLinecap="round">
        <path d="M110 66Q113.6 76 110 86" strokeWidth={3.2} />
        <path d="M116.4 61Q121.6 76 116.4 91" strokeWidth={2.8} opacity={0.55} />
      </g>
      <path d={band} fill="none" stroke={T2} strokeWidth={8} strokeLinecap="round" transform={DEPTH} />
      <path d={band} fill="none" stroke={W} strokeWidth={8} strokeLinecap="round" />
      <path d="M37 52A24 24 0 0 1 56 34.4" fill="none" stroke={T} strokeWidth={2.4} strokeLinecap="round" />
      <g fill={D}>
        <rect x={37} y={65} width={7.5} height={24} rx={3.75} />
        <rect x={75.5} y={65} width={7.5} height={24} rx={3.75} />
      </g>
      <g fill={T2} transform={DEPTH}>
        <rect x={20} y={60} width={19} height={34} rx={9.5} />
        <rect x={81} y={60} width={19} height={34} rx={9.5} />
      </g>
      <g fill={W}>
        <rect x={20} y={60} width={19} height={34} rx={9.5} />
        <rect x={81} y={60} width={19} height={34} rx={9.5} />
      </g>
      <g fill={T}>
        <rect x={24} y={66} width={4.6} height={15} rx={2.3} />
        <rect x={85} y={66} width={4.6} height={15} rx={2.3} />
      </g>
      <g fill={C.sun}>
        <rect x={49} y={70} width={4.6} height={14} rx={2.3} />
        <rect x={55.6} y={64} width={4.6} height={26} rx={2.3} />
        <rect x={62.2} y={68} width={4.6} height={18} rx={2.3} />
        <rect x={68.8} y={73} width={4.6} height={8} rx={2.3} />
      </g>
    </g>
  );
}

/** Open book with page lines, a highlighted sentence and a ribbon bookmark. */
export function ReadingEmblem() {
  return (
    <g>
      <path d="M18 52Q40 43.5 60 54Q80 43.5 102 52V93Q80 85 60 96Q40 85 18 93Z" fill={D} stroke={D} strokeWidth={3} strokeLinejoin="round" />
      <g fill={W} stroke={W} strokeWidth={2} strokeLinejoin="round">
        <path d="M22 46Q41 38 60 48V90Q41 80 22 88Z" />
        <path d="M98 46Q79 38 60 48V90Q79 80 98 88Z" />
      </g>
      <path d="M60 48Q67 43.4 74 41.6V83.4Q67 85.4 60 90Z" fill={T} />
      <path d="M60 48.5V89.5" stroke={T2} strokeWidth={2.2} strokeLinecap="round" />
      <path d="M29 62.6Q40.5 58.4 52.6 62.6" fill="none" stroke={C.sun} strokeWidth={5.4} strokeLinecap="round" opacity={0.95} />
      <g fill="none" stroke={T2} strokeWidth={2.6} strokeLinecap="round">
        <path d="M29 54.4Q40.5 50 52.6 54.4" />
        <path d="M29 70.8Q40.5 66.6 52.6 70.8" />
        <path d="M29 79Q37 76 45 77" />
        <path d="M67.4 62.6Q79.5 58.4 91 62.6" />
        <path d="M67.4 70.8Q79.5 66.6 91 70.8" />
        <path d="M67.4 79Q76 75.6 84 77.4" />
      </g>
      <path d="M77 37.5H87V63L82 57.6L77 63Z" fill={C.pink} stroke={C.pink} strokeWidth={1.4} strokeLinejoin="round" />
      <path d="M82 37.5H87V63L82 57.6Z" fill={C.pinkDeep} opacity={0.45} />
    </g>
  );
}

/** A sheet of writing with a chunky pencil finishing the last line. */
export function WritingEmblem() {
  return (
    <g>
      <g transform="rotate(-8 54 62)">
        <rect x={30} y={28} width={48} height={64} rx={6} fill={T2} transform={DEPTH} />
        <rect x={30} y={28} width={48} height={64} rx={6} fill={W} />
        <path d="M66 28H72Q78 28 78 34V40Z" fill={T} />
        <g fill="none" stroke={T2} strokeWidth={3} strokeLinecap="round">
          <path d="M38 41H62" />
          <path d="M38 50H70" />
          <path d="M38 59H70" />
          <path d="M38 68H58" />
        </g>
        <path d="M38 80Q41.5 75 45 80T52 80T59 80" fill="none" stroke={D} strokeWidth={2.8} strokeLinecap="round" />
      </g>
      <g transform="translate(64 84) rotate(-50)">
        <path d="M0 0L10 -5V5Z" fill="#ffe7c2" stroke="#ffe7c2" strokeWidth={1} strokeLinejoin="round" />
        <path d="M0 0L4 -2V2Z" fill={D} stroke={D} strokeWidth={1} strokeLinejoin="round" />
        <rect x={10} y={-5} width={34} height={10} fill={C.sky} />
        <rect x={10} y={1.2} width={34} height={3.8} fill={C.skyDeep} />
        <rect x={12} y={-3.4} width={30} height={1.8} rx={0.9} fill="#fff" opacity={0.55} />
        <rect x={44} y={-5} width={5} height={10} fill="#eef1ff" />
        <rect x={44} y={1.2} width={5} height={3.8} fill="#c9d0f5" />
        <path d="M49 -5H54A5 5 0 0 1 54 5H49Z" fill={C.pink} />
      </g>
    </g>
  );
}

/** A studio microphone with a little speech bubble and sound waves. */
export function SpeakingEmblem() {
  const holder = 'M37 56V60A23 23 0 0 0 83 60V56';
  return (
    <g>
      <g fill="none" stroke={W} strokeLinecap="round">
        <path d="M30 43Q25.6 52 30 61" strokeWidth={3.2} opacity={0.95} />
        <path d="M23 38.6Q16.6 52 23 65.4" strokeWidth={2.8} opacity={0.55} />
      </g>
      <g fill="none" stroke={T2} strokeWidth={6.4} strokeLinecap="round" transform={DEPTH}>
        <path d={holder} />
        <path d="M60 83V95M46 96.5H74" />
      </g>
      <g fill="none" stroke={W} strokeWidth={6.4} strokeLinecap="round">
        <path d={holder} />
        <path d="M60 83V95M46 96.5H74" />
      </g>
      <rect x={45} y={24} width={30} height={48} rx={15} fill={T2} transform={DEPTH} />
      <rect x={45} y={24} width={30} height={48} rx={15} fill={W} />
      <g fill="none" stroke={T2} strokeWidth={2.6} strokeLinecap="round">
        <path d="M51 38H69" />
        <path d="M51 46H69" />
        <path d="M51 54H69" />
      </g>
      <rect x={49.4} y={30} width={4.6} height={15} rx={2.3} fill={T} />
      <path d="M86 15H104A7 7 0 0 1 111 22V31A7 7 0 0 1 104 38H95L86.5 45.5L88.6 38H86A7 7 0 0 1 79 31V22A7 7 0 0 1 86 15Z" fill={C.sunDeep} transform="translate(1.4 2)" />
      <path d="M86 15H104A7 7 0 0 1 111 22V31A7 7 0 0 1 104 38H95L86.5 45.5L88.6 38H86A7 7 0 0 1 79 31V22A7 7 0 0 1 86 15Z" fill={C.sun} />
      <g fill="#fff">
        <circle cx={87.4} cy={26.5} r={2.5} />
        <circle cx={95} cy={26.5} r={2.5} />
        <circle cx={102.6} cy={26.5} r={2.5} />
      </g>
    </g>
  );
}

/** Three fanned flash cards, the front one showing letters. */
export function VocabularyEmblem() {
  return (
    <g>
      <g transform="rotate(-17 60 104)">
        <rect x={40} y={36} width={40} height={54} rx={7} fill={T2} />
        <path d="M49 50H63M49 58H58" stroke={W} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      </g>
      <g transform="rotate(16 60 104)">
        <rect x={40} y={36} width={40} height={54} rx={7} fill={C.sunDeep} transform="translate(1.6 2.2)" />
        <rect x={40} y={36} width={40} height={54} rx={7} fill={C.sun} />
        <path d="M62 50H71M66 58H71" stroke={W} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      </g>
      <g transform="rotate(-2 60 104)">
        <rect x={39} y={31} width={42} height={57} rx={7.5} fill={D} opacity={0.3} transform="translate(2 3)" />
        <rect x={39} y={31} width={42} height={57} rx={7.5} fill={W} />
        <text x={60} y={65} textAnchor="middle" fontSize={25} fontWeight={800} fontFamily="var(--font-display)" letterSpacing="-0.5" fill={D}>
          Aa
        </text>
        <g stroke={T2} strokeWidth={3} strokeLinecap="round">
          <path d="M48 74.5H72" />
          <path d="M53 81H67" />
        </g>
        <circle cx={46.6} cy={38.6} r={2.4} fill={T2} />
      </g>
    </g>
  );
}
