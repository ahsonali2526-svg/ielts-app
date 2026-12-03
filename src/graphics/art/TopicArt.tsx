import { memo } from 'react';
import {
  Baby, BookOpen, Brain, Briefcase, Building, Coffee, Coins, Cpu, Drama, FlaskConical, Gavel, Globe, GraduationCap,
  Handshake, HeartPulse, Hourglass, House, Landmark, Languages, Leaf, MessagesSquare, Newspaper, Palette, Plane, Rocket,
  TrainFront, Trees, Users, Utensils, Volleyball, Zap, type LucideIcon,
} from 'lucide-react';
import type { TOPICS } from '@/content/constants';
import { cls, useUid } from './shared';

export type TopicKey = (typeof TOPICS)[number];

export interface TopicStyle {
  icon: LucideIcon;
  /** Tile gradient (top-left, bottom-right). */
  from: string;
  to: string;
}

/** One hue and pictogram per content topic, so decks and essay lists look colourful. */
export const TOPIC_STYLES: Record<TopicKey, TopicStyle> = {
  education: { icon: GraduationCap, from: '#8b94fb', to: '#4f46e5' },
  technology: { icon: Cpu, from: '#3fd8ee', to: '#0e7c94' },
  environment: { icon: Leaf, from: '#4fdc8c', to: '#15803d' },
  health: { icon: HeartPulse, from: '#fd8496', to: '#e11d48' },
  work: { icon: Briefcase, from: '#fbbf3c', to: '#d97706' },
  business: { icon: Handshake, from: '#6baefb', to: '#2563eb' },
  society: { icon: Users, from: '#ad94fb', to: '#7c3aed' },
  family: { icon: Baby, from: '#f9a2cf', to: '#db2777' },
  crime: { icon: Gavel, from: '#9aa8bd', to: '#475569' },
  government: { icon: Landmark, from: '#8aa2f6', to: '#3730a3' },
  globalisation: { icon: Globe, from: '#3fd9c5', to: '#0f766e' },
  media: { icon: Newspaper, from: '#fc9a4c', to: '#ea580c' },
  culture: { icon: Drama, from: '#ea86fa', to: '#a21caf' },
  arts: { icon: Palette, from: '#c68dfc', to: '#7e22ce' },
  travel: { icon: Plane, from: '#4cc4f9', to: '#0369a1' },
  transport: { icon: TrainFront, from: '#fbc53a', to: '#e58a00' },
  cities: { icon: Building, from: '#a9b7d1', to: '#56668f' },
  housing: { icon: House, from: '#dcae84', to: '#9a4a12' },
  science: { icon: FlaskConical, from: '#67ead6', to: '#0891b2' },
  sport: { icon: Volleyball, from: '#f97f7f', to: '#dc2626' },
  food: { icon: Utensils, from: '#fdb574', to: '#f2630f' },
  language: { icon: Languages, from: '#9a8dff', to: '#5746e0' },
  history: { icon: Hourglass, from: '#dcc391', to: '#a16207' },
  nature: { icon: Trees, from: '#9bd93a', to: '#3f7d12' },
  psychology: { icon: Brain, from: '#f3a8fc', to: '#c026d3' },
  economy: { icon: Coins, from: '#63e2b4', to: '#059669' },
  energy: { icon: Zap, from: '#fbd13a', to: '#dd8b02' },
  space: { icon: Rocket, from: '#7477f3', to: '#231c66' },
  communication: { icon: MessagesSquare, from: '#62dff3', to: '#0284c7' },
  lifestyle: { icon: Coffee, from: '#fda7b3', to: '#f43f5e' },
};

const NEUTRAL: TopicStyle = { icon: BookOpen, from: '#b3bbd6', to: '#6f7a9e' };

/** Style for a topic name; unknown names get the neutral tile. */
export function topicStyle(topic: string): TopicStyle {
  return Object.hasOwn(TOPIC_STYLES, topic) ? TOPIC_STYLES[topic as TopicKey] : NEUTRAL;
}

export interface TopicArtProps {
  /** One of the content TOPICS; anything else renders the neutral tile. */
  topic: string;
  /** Rendered width and height in px (default 44). */
  size?: number;
  className?: string;
}

/** Small rounded gradient tile with the topic's pictogram. */
export const TopicArt = memo(function TopicArt({ topic, size = 44, className }: TopicArtProps) {
  const uid = useUid('p');
  const style = topicStyle(topic);
  const Icon = style.icon;
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden data-topic={topic} className={cls('c9a-svg', className)}>
      <defs>
        <linearGradient id={`${uid}g`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor={style.from} />
          <stop offset="1" stopColor={style.to} />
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
