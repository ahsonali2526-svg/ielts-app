/**
 * One-minute typing check. IELTS is computer-delivered now, so typing speed decides how much of the Writing hour is
 * left for planning and checking. Words per minute follow the usual convention (five characters = one word), counted
 * on correct characters only, so mistakes are not rewarded.
 */

export interface TypingText {
  id: string;
  title: string;
  text: string;
}

/** Original IELTS-style Task 2 paragraphs (plain ASCII, so every character can be typed on any keyboard). */
export const TYPING_TEXTS: readonly TypingText[] = [
  {
    id: 'green-space',
    title: 'Green space in cities',
    text:
      'In many cities, the space set aside for parks and gardens has shrunk as housing and roads have expanded. Some people argue that this is an acceptable price for economic growth, while others believe that green space is essential to the health of a city. In my view, the second position is more convincing. Parks give residents a place to exercise, which reduces the pressure on health services, and trees cool the streets during increasingly hot summers. Furthermore, shared outdoor spaces bring neighbours together and can make communities feel safer. Admittedly, land in city centres is expensive, and councils must balance competing demands. However, green space does not always require large plots: rooftop gardens, planted walls and small pocket parks can deliver many of the same benefits at a lower cost.',
  },
  {
    id: 'home-working',
    title: 'Working from home',
    text:
      'Over the past decade, a growing number of employees have begun to work from home for at least part of the week. This trend has clear advantages. Workers save the time and money they would otherwise spend commuting, and many report that they can concentrate better without the interruptions of a busy office. Employers may also benefit, since they need less office space and can recruit staff from a wider area. On the other hand, working remotely can be isolating, particularly for younger employees who learn a great deal by watching experienced colleagues. It can also blur the line between work and private life. On balance, a mixed arrangement seems to offer the best of both worlds: a few days at home for focused tasks, and regular days together for teamwork and training.',
  },
  {
    id: 'early-languages',
    title: 'Starting languages early',
    text:
      'It is often claimed that children should begin learning a foreign language at primary school rather than waiting until secondary school. Supporters of this idea point out that young children imitate sounds easily and are less afraid of making mistakes, which helps them develop natural pronunciation. Early lessons may also encourage curiosity about other cultures at an age when attitudes are still being formed. Nevertheless, an early start is not a guarantee of success. If lessons are short, infrequent or taught by teachers who lack confidence in the language, pupils may make little progress and lose interest. Older learners, by contrast, can draw on stronger reading skills and a better understanding of grammar. For these reasons, the quality and regularity of teaching matter more than the age at which it begins.',
  },
  {
    id: 'free-transport',
    title: 'Free public transport',
    text:
      'Traffic congestion has become a serious problem in many urban areas, and governments are under pressure to find solutions. One common proposal is to make public transport free for everyone. Advocates argue that free buses and trains would persuade drivers to leave their cars at home, reducing both journey times and air pollution. It would also help people on low incomes, for whom fares can be a significant expense. Critics, however, note that removing fares would cost a great deal of public money, which might be better spent on improving services. After all, many people drive because buses are slow or unreliable, not because they are expensive. In my opinion, the most effective approach would combine lower fares with more frequent, faster and better connected routes.',
  },
];

/** Phone keyboards insert curly quotes and non-breaking spaces; treat them as the plain characters. */
export function normaliseTyped(value: string): string {
  return value.replace(/[‘’‛′]/g, "'").replace(/[“”″]/g, '"').replace(/[   ]/g, ' ').replace(/[–—]/g, '-');
}

export type CharState = 'correct' | 'wrong' | 'pending';

/** State of every character of the target text for the typed input. */
export function charStates(target: string, typed: string): CharState[] {
  const input = normaliseTyped(typed);
  return Array.from(target, (ch, i) => (i >= input.length ? 'pending' : input[i] === ch ? 'correct' : 'wrong'));
}

export interface TypingStats {
  typedChars: number;
  correctChars: number;
  errors: number;
  /** Correct characters / 5 per minute. */
  wpm: number;
  /** 0..1 (1 when nothing has been typed yet, so the first glance is not a red 0%). */
  accuracy: number;
  /** Whole words typed exactly right, in place. */
  correctWords: number;
  typedWords: number;
}

export function typingStats(target: string, typed: string, seconds: number): TypingStats {
  const input = normaliseTyped(typed).slice(0, target.length);
  let correctChars = 0;
  for (let i = 0; i < input.length; i += 1) if (input[i] === target[i]) correctChars += 1;
  const typedChars = input.length;
  const minutes = Math.max(1, Number.isFinite(seconds) ? seconds : 0) / 60;
  const targetWords = target.split(/\s+/);
  const typedWordList = input.split(/\s+/).filter(Boolean);
  // A word still being typed (no space after it yet) only counts once it matches in full.
  const correctWords = typedWordList.filter((word, i) => word === targetWords[i]).length;
  return {
    typedChars,
    correctChars,
    errors: typedChars - correctChars,
    wpm: Math.round(correctChars / 5 / minutes),
    accuracy: typedChars === 0 ? 1 : correctChars / typedChars,
    correctWords,
    typedWords: typedWordList.length,
  };
}

export type SpeedLevel = 'slow' | 'steady' | 'comfortable' | 'fast';

export interface SpeedAdvice {
  level: SpeedLevel;
  title: string;
  body: string;
  /** Minutes of pure typing for a 250-word Task 2 (`null` at 0 wpm). */
  minutesFor250: number | null;
}

/** 25 wpm types a 250-word essay in 10 minutes, leaving 30 of the 40 for planning and checking. */
export const COMFORTABLE_WPM = 25;

export function speedAdvice(wpm: number): SpeedAdvice {
  const speed = Number.isFinite(wpm) ? Math.max(0, wpm) : 0;
  const minutesFor250 = speed > 0 ? Math.ceil(250 / speed) : null;
  const mins = minutesFor250 === null ? 'a long time' : `about ${minutesFor250} minutes`;
  if (speed < 15) {
    return {
      level: 'slow',
      minutesFor250,
      title: 'Typing will eat into your thinking time',
      body: `At this speed 250 words take ${mins} to type, which leaves little of the 40 for planning and checking. Ten minutes of typing practice a day makes a quick difference. Some countries also offer Writing on Paper.`,
    };
  }
  if (speed < COMFORTABLE_WPM) {
    return {
      level: 'steady',
      minutesFor250,
      title: 'Enough to finish, but tight',
      body: `250 words take ${mins} to type. You will finish, but a little daily practice would free up more time to plan and proofread.`,
    };
  }
  if (speed < 40) {
    return {
      level: 'comfortable',
      minutesFor250,
      title: 'Comfortable for the Writing test',
      body: `250 words take ${mins} to type, leaving most of the 40 minutes for planning, writing well and checking.`,
    };
  }
  return {
    level: 'fast',
    minutesFor250,
    title: 'Fast fingers',
    body: `250 words take ${mins} to type. Spend the time you save on a clear plan and a careful final check.`,
  };
}

/** A text to type: a given id, else the next one after `previousId` (so "Try another" always changes it). */
export function nextText(previousId: string | null): TypingText {
  const index = TYPING_TEXTS.findIndex((t) => t.id === previousId);
  return TYPING_TEXTS[(index + 1) % TYPING_TEXTS.length] ?? (TYPING_TEXTS[0] as TypingText);
}
