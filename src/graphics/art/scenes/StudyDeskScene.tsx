import { memo } from 'react';
import { NimbusFigure } from '../Mascot';
import { C, cls, Sparkle, starPath, useUid } from '../shared';
import { Cloud, SkyDefs } from './parts';

export interface StudyDeskSceneProps {
  animated?: boolean;
  className?: string;
}

/** A cosy study corner: window on the dawn sky, laptop, books, a warm lamp and Nimbus reading. */
export const StudyDeskScene = memo(function StudyDeskScene({ animated = true, className }: StudyDeskSceneProps) {
  const uid = useUid('d');
  const a = (name: string) => (animated ? name : undefined);
  return (
    <svg viewBox="0 0 400 260" width="100%" aria-hidden className={cls('c9a-scene', className)} style={{ display: 'block', height: 'auto' }}>
      <defs>
        <SkyDefs uid={uid} />
        <linearGradient id={`${uid}wall`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--art-wall-1)" />
          <stop offset="1" stopColor="var(--art-wall-2)" />
        </linearGradient>
        <linearGradient id={`${uid}wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--art-wood-1)" />
          <stop offset="1" stopColor="var(--art-wood-2)" />
        </linearGradient>
        <linearGradient id={`${uid}scr`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={C.brandLight} />
          <stop offset="1" stopColor={C.brandDeep} />
        </linearGradient>
        <linearGradient id={`${uid}light`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd86b" stopOpacity={0.5} />
          <stop offset="1" stopColor="#ffd86b" stopOpacity={0} />
        </linearGradient>
        <clipPath id={`${uid}frame`}>
          <rect width={400} height={260} rx={28} />
        </clipPath>
        <clipPath id={`${uid}glass`}>
          <rect x={46} y={36} width={112} height={98} rx={8} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}frame)`}>
        <rect width={400} height={260} fill={`url(#${uid}wall)`} />

        {/* window */}
        <rect x={38} y={28} width={128} height={114} rx={14} fill={C.cloud} stroke={C.cloudLine} strokeWidth={1.4} />
        <g clipPath={`url(#${uid}glass)`}>
          <rect x={46} y={36} width={112} height={98} fill={`url(#${uid}sky)`} />
          <g style={{ opacity: 'var(--art-sun-o)' }}>
            <circle cx={126} cy={100} r={26} fill="#ffe9a8" opacity={0.5} />
            <circle cx={126} cy={100} r={16} fill={`url(#${uid}sun)`} />
          </g>
          <g style={{ opacity: 'var(--art-moon-o)' }} transform="translate(126 68) scale(0.42)">
            <path d="M1.3 -34A34 34 0 1 0 31.5 12.9A28 28 0 1 1 1.3 -34Z" fill="#f1eeff" />
          </g>
          <g style={{ opacity: 'var(--art-star-o)' }} fill="#fff">
            <circle cx={62} cy={50} r={1.2} />
            <circle cx={88} cy={62} r={1} />
            <circle cx={108} cy={46} r={1.3} />
            <circle cx={146} cy={104} r={1} />
          </g>
          <g style={{ opacity: 'var(--art-far-cloud-o)' }}>
            <Cloud x={54} y={52} w={44} fill="var(--art-far-cloud)" className={a('c9a-drift-a')} />
          </g>
          <path d="M46 118C66 104 86 108 104 114C124 120 140 108 158 112V134H46Z" fill="var(--art-hill-1)" />
          <path d="M46 128C70 118 96 126 120 124C136 122 148 124 158 122V134H46Z" fill="var(--art-hill-2)" />
        </g>
        <path d="M102 36V134M46 86H158" stroke={C.cloud} strokeWidth={5} />
        <rect x={30} y={139} width={144} height={10} rx={5} fill={C.cloudShade} transform="translate(0 2)" />
        <rect x={30} y={139} width={144} height={10} rx={5} fill={C.cloud} stroke={C.cloudLine} strokeWidth={1.2} />

        {/* shelf */}
        <rect x={244} y={76} width={124} height={8} rx={4} fill={`url(#${uid}wood)`} />
        <rect x={256} y={42} width={12} height={34} rx={3} fill="#8b5cf6" />
        <rect x={269} y={48} width={10} height={28} rx={3} fill={C.mintDeep} />
        <rect x={280} y={38} width={13} height={38} rx={3} fill={C.pink} />
        <path d="M283.4 46H289.6" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.7} />
        <rect x={297} y={50} width={11} height={27} rx={3} fill={C.sky} transform="rotate(14 302 76)" />
        <g transform="translate(340 76)">
          <rect x={-9} y={-5} width={18} height={5} rx={2} fill={C.sunDeep} />
          <rect x={-2.4} y={-12} width={4.8} height={8} fill={C.sunDeep} />
          <path d="M-9 -30H9V-22A9 9 0 0 1 -9 -22Z" fill={C.sun} />
          <path d="M-9 -27H-13.4V-25A5 5 0 0 0 -8.6 -20M9 -27H13.4V-25A5 5 0 0 1 8.6 -20" fill="none" stroke={C.sun} strokeWidth={2.2} strokeLinecap="round" />
          <path d={starPath(0, -22.6, 4)} fill="#fff" />
        </g>

        {/* lamp and its light */}
        <path d="M296 122L262 196H352L330 122Z" fill={`url(#${uid}light)`} />
        <path d="M352 196V150L318 114" fill="none" stroke={C.brandDeep} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={352} cy={150} r={4.4} fill={C.brandLight} />
        <path d="M298 122L310 102Q313 98 317.6 100.6L334 110Q338 112.6 335.6 117L332 124Z" fill={C.sun} stroke={C.sun} strokeWidth={2} strokeLinejoin="round" />
        <path d="M298 122L332 124" stroke={C.sunDeep} strokeWidth={3.2} strokeLinecap="round" />
        <ellipse cx={352} cy={196} rx={17} ry={5} fill={C.brandDeep} />

        {/* desk */}
        <rect y={196} width={400} height={64} fill={`url(#${uid}wood)`} />
        <rect y={196} width={400} height={5} fill="#fff" opacity={0.28} />

        {/* books with Nimbus on top */}
        <g>
          <rect x={56} y={183} width={76} height={13} rx={3.4} fill="#8b5cf6" />
          <rect x={124} y={185.4} width={8} height={8.2} rx={1.6} fill="#f1eeff" />
          <rect x={64} y={170} width={62} height={13} rx={3.4} fill={C.mintDeep} />
          <rect x={64} y={172.4} width={8} height={8.2} rx={1.6} fill="#eafff6" />
          <rect x={60} y={157} width={68} height={13} rx={3.4} fill={C.sunDeep} />
          <rect x={120} y={159.4} width={8} height={8.2} rx={1.6} fill="#fff5dc" />
          <path d="M70 163.5H96M74 189.5H104" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.6} />
        </g>
        <g className={a('c9a-bob-slow')}>
          <NimbusFigure mood="read" uid={`${uid}n`} shadow={false} transform="translate(64 104) scale(0.5)" />
        </g>

        {/* laptop */}
        <rect x={152} y={110} width={104} height={80} rx={9} fill="var(--art-device)" />
        <rect x={157.5} y={115.5} width={93} height={66} rx={5} fill={`url(#${uid}scr)`} />
        <path d="M157.5 150L204 115.5H162.5Q157.5 115.5 157.5 120.5Z" fill="#fff" opacity={0.1} />
        <g fill="#fff">
          <rect x={172} y={160} width={11} height={13} rx={3} opacity={0.75} />
          <rect x={188} y={151} width={11} height={22} rx={3} opacity={0.85} />
          <rect x={204} y={141} width={11} height={32} rx={3} opacity={0.95} />
          <rect x={220} y={130} width={11} height={43} rx={3} />
        </g>
        <Sparkle x={178} y={132} r={6} fill={C.sun} className={a('c9a-twinkle')} />
        <path d="M140 190H268Q268 198 260 198H148Q140 198 140 190Z" fill="#d7dcfa" />
        <rect x={140} y={188} width={128} height={4.4} rx={2.2} fill="#f4f5ff" />
        <rect x={192} y={192.6} width={24} height={2.6} rx={1.3} fill="#b3bbee" />

        {/* mug */}
        <g>
          <g fill="none" stroke={C.cloudLine} strokeWidth={2.4} strokeLinecap="round" opacity={0.9}>
            <path d="M287 164Q283 158 287 152T287 141" className={a('c9a-rise')} />
            <path d="M296 166Q292 160 296 154T296 144" className={a('c9a-rise-2')} />
          </g>
          <path d="M303 177H308A6.5 6.5 0 0 1 308 190H303" fill="none" stroke={C.pinkDeep} strokeWidth={3.6} strokeLinecap="round" />
          <path d="M278 170H305V190Q305 197 298 197H285Q278 197 278 190Z" fill={C.pink} />
          <path d="M282.4 175V186" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.55} />
        </g>

        {/* plant on the free end of the sill, clear of Nimbus and the laptop */}
        <g transform="translate(-102 0)">
          <path d="M150 124Q142 116 146 106Q154 112 152 124ZM154 124Q156 110 166 108Q166 120 156 126Z" fill={C.mintDeep} />
          <path d="M152 126Q150 112 152 100Q158 112 154 126Z" fill={C.mint} />
          <path d="M143 124H163L160.6 139H145.4Z" fill={C.orange} stroke={C.orange} strokeWidth={2} strokeLinejoin="round" />
          <rect x={141.4} y={122} width={23.2} height={5} rx={2.5} fill="#f97316" />
        </g>
      </g>
    </svg>
  );
});
