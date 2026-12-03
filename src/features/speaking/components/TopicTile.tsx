/**
 * A rounded gradient tile with a Part 1 topic's own pictogram, drawn in the same style as the art module's TopicArt
 * (lit corner, soft shade, icon with a drop shadow) but with a specific icon per topic (music, tea, taxis ...).
 */
import { memo, useId } from 'react';
import { part1Look } from '../logic/topics';

export const TopicTile = memo(function TopicTile({ id, topic, size = 48, className }: { id: string; topic?: string; size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const { icon: Icon, from, to } = part1Look(id, topic);
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${uid}g`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <clipPath id={`${uid}c`}>
          <rect x={2} y={2} width={44} height={44} rx={14} />
        </clipPath>
      </defs>
      <rect x={2} y={2} width={44} height={44} rx={14} fill={`url(#${uid}g)`} />
      <g clipPath={`url(#${uid}c)`}>
        <circle cx={8} cy={4} r={24} fill="#fff" opacity={0.16} />
        <circle cx={44} cy={46} r={15} fill="#000" opacity={0.08} />
      </g>
      <path d="M8.6 17.4V15.6A7 7 0 0 1 15.6 8.6H18" fill="none" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" opacity={0.55} />
      <Icon x={12.7} y={13.5} size={24} color="#000" strokeWidth={2.2} opacity={0.18} />
      <Icon x={12} y={12} size={24} color="#fff" strokeWidth={2.2} />
    </svg>
  );
});
