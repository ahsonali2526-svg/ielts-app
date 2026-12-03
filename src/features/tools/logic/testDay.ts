/**
 * Test-day helpers: the countdown, the advice for where the learner is in it, the packing checklist (ticks are kept
 * as `testday/<itemId>` in the progress store's `done` map) and the clock-time timeline of the computer test.
 * Facts follow docs/research/format.md and study-plans-requirements.md section 4 (in our own words).
 */
import { daysUntil } from '@/lib/dates';
import type { SectionMinutes } from './facts';

export const checklistKey = (id: string) => `testday/${id}`;

export interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
}

export interface ChecklistGroup {
  id: 'bring' | 'night' | 'day';
  title: string;
  blurb: string;
  items: readonly ChecklistItem[];
}

export const CHECKLIST: readonly ChecklistGroup[] = [
  {
    id: 'bring',
    title: 'What to bring',
    blurb: 'Pack light: the centre gives you almost everything.',
    items: [
      { id: 'id', title: 'The passport or ID card you booked with', detail: 'It must be the same document, original and in date. It is checked again before Speaking.' },
      { id: 'confirmation', title: 'Your booking email, with the time and address', detail: 'Read your own centre’s instructions: local rules can be stricter.' },
      { id: 'water', title: 'Water in a clear bottle, if your centre allows it', detail: 'Food is not allowed in the test room.' },
      { id: 'phone-plan', title: 'A plan for your phone, watch and bag', detail: 'They stay outside the room, switched off. The screen and the room show the time.' },
      { id: 'stationery', title: 'No pens, paper or headphones of your own', detail: 'The centre gives you paper, a pen or pencil and headphones.' },
    ],
  },
  {
    id: 'night',
    title: 'The night before',
    blurb: 'Light review, a packed bag and a proper sleep.',
    items: [
      { id: 'reread', title: 'Re-read the check-in time and address', detail: 'Arrive by the time on your confirmation. Late arrivals may be turned away.' },
      { id: 'route', title: 'Plan your route with time to spare', detail: 'Allow for traffic, parking and finding the room.' },
      { id: 'pack-id', title: 'Put your ID by the door', detail: 'Without it you cannot sit the test.' },
      { id: 'light-review', title: 'Under an hour of light review', detail: 'Skim your error log. Nothing new tonight.' },
      { id: 'sleep', title: 'Aim for 7 to 9 hours of sleep', detail: 'Listening needs a fresh, focused mind.' },
      { id: 'alarms', title: 'Set two alarms', detail: 'One on your phone and one somewhere else.' },
    ],
  },
  {
    id: 'day',
    title: 'On the day',
    blurb: 'Calm routine, early arrival, steady breathing.',
    items: [
      { id: 'breakfast', title: 'A normal breakfast', detail: 'Keep to your usual tea or coffee: today is not the day to change it.' },
      { id: 'arrive', title: 'Arrive early for check-in', detail: 'Some centres ask for 30 minutes before the start. You will have a photo taken.' },
      { id: 'toilet', title: 'Use the toilet before you go in', detail: 'Listening, Reading and Writing run back to back. The clock keeps running if you leave.' },
      { id: 'volume', title: 'Set the volume in the sound check', detail: 'You can change it during Listening too, but the recording only plays once.' },
      { id: 'breathe', title: 'A few slow breaths before each section', detail: 'Nerves mean you are ready. Breathe out for longer than you breathe in.' },
      { id: 'speaking-id', title: 'Take your ID to Speaking as well', detail: 'Speaking is usually the same day, before or after the other three parts.' },
    ],
  },
];

export const CHECKLIST_SIZE = CHECKLIST.reduce((sum, group) => sum + group.items.length, 0);

/* ------------------------------------------------------------------ countdown */

export type CountdownPhase = 'none' | 'past' | 'today' | 'tomorrow' | 'week' | 'fortnight' | 'month' | 'far';

export interface Countdown {
  days: number | null;
  phase: CountdownPhase;
  weeks: number;
  /** Days left over after whole weeks. */
  extra: number;
}

export function countdown(testDate: string | null | undefined, today?: string): Countdown {
  const days = daysUntil(testDate, today ?? new Date());
  if (days === null) return { days: null, phase: 'none', weeks: 0, extra: 0 };
  let phase: CountdownPhase;
  if (days < 0) phase = 'past';
  else if (days === 0) phase = 'today';
  else if (days === 1) phase = 'tomorrow';
  else if (days <= 7) phase = 'week';
  else if (days <= 14) phase = 'fortnight';
  else if (days <= 42) phase = 'month';
  else phase = 'far';
  const positive = Math.max(0, days);
  return { days, phase, weeks: Math.floor(positive / 7), extra: positive % 7 };
}

export interface PhaseTip {
  title: string;
  body: string;
}

/** What to focus on now, from the research timeline (7 days, 2 days, the day before, the morning). */
export function phaseTip(cd: Countdown): PhaseTip {
  const days = cd.days ?? 0;
  switch (cd.phase) {
    case 'none':
      return { title: 'Add your test date', body: 'Nimbus will count down with you and tell you what to do each week.' };
    case 'past':
      return { title: 'How did it go?', body: 'Results for the computer test usually arrive in 1 to 5 days. Booked another test? Set the new date.' };
    case 'today':
      return { title: 'Today is the day', body: 'Eat breakfast, take your ID, arrive early and breathe. You have prepared for this.' };
    case 'tomorrow':
      return { title: 'Tomorrow is the day', body: 'Under an hour of light review, pack your ID and get to bed in good time.' };
    case 'week':
      return days <= 2
        ? { title: 'Ease off', body: 'One last timed section at most. Stop learning new material and rest your brain.' }
        : { title: 'Final week', body: 'Check the venue, the start time and that your ID is in date. Sit a last full mock at the same time of day as your test.' };
    case 'fortnight':
      return { title: 'Two weeks to go', body: 'Timed sections and full mocks now. Fix the mistakes they show you, one question type at a time.' };
    case 'month':
      return { title: 'A few weeks to go', body: 'A steady daily plan pays off now: practise under time and keep an error log.' };
    default:
      return { title: 'Plenty of time', body: 'Build your English steadily: a study plan and a little every day beat last-minute cramming.' };
  }
}

/* ------------------------------------------------------------------ timeline */

export interface TimelineStep {
  id: 'checkin' | 'listening' | 'reading' | 'writing' | 'finish';
  title: string;
  detail: string;
  /** Minutes from the official start (check-in is negative). */
  offset: number;
  /** Length in minutes (0 for a moment such as "finished"). */
  minutes: number;
}

/** Arrive this many minutes before the start (IDP Australia's figure; centres set their own). */
export const CHECKIN_MINUTES = 30;

export function sessionTimeline(m: SectionMinutes): TimelineStep[] {
  const listening = m.listening + m.listeningCheck;
  return [
    { id: 'checkin', title: 'Check-in', detail: 'ID check and photo. Bags, phone and watch go into storage.', offset: -CHECKIN_MINUTES, minutes: CHECKIN_MINUTES },
    { id: 'listening', title: 'Listening', detail: `4 parts, 40 questions. Type as you listen; ${m.listeningCheck} minutes at the end to check.`, offset: 0, minutes: listening },
    { id: 'reading', title: 'Reading', detail: '3 passages, 40 questions. About 20 minutes a passage.', offset: listening, minutes: m.reading },
    { id: 'writing', title: 'Writing', detail: 'Task 1 (150+ words, about 20 min), then Task 2 (250+ words, about 40 min).', offset: listening + m.reading, minutes: m.writing },
    { id: 'finish', title: 'Written test done', detail: 'No breaks along the way, so pace yourself.', offset: listening + m.reading + m.writing, minutes: 0 },
  ];
}

/** "09:30" from minutes after midnight (wraps round the day). */
export function clockTime(minutesAfterMidnight: number): string {
  const total = ((Math.round(minutesAfterMidnight) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Minutes after midnight from "HH:MM" (`null` for anything else). */
export function parseClock(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h < 24 && m < 60 ? h * 60 + m : null;
}

/** "2 h 32 min" for a duration in minutes. */
export function formatMinutes(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest} min`;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}
