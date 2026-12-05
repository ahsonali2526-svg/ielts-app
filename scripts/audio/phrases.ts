/**
 * Every line the app's examiner can say aloud, as sentences (the unit phrase clips are recorded in). The lines are
 * put together the way src/features/speaking builds them (interview.ts, CueScreen, the mock test's Speaking stage);
 * tests/unit/audio-plan.test.ts checks that each line those builders make is covered, so the two cannot drift apart
 * unnoticed. A line that is not covered is simply read by the device's voices.
 */
import { phraseSentences } from '../../src/lib/speech/recorded/keys';

export interface PhrasePart1Topic {
  topic: string;
  questions: readonly { q: string }[];
}

export interface PhraseCueCard {
  title: string;
  bullets: readonly string[];
  followUps: readonly string[];
  part3: readonly { q: string }[];
}

/** Copies of interview.ts helpers (tested against the originals). */
export function lowerFirst(text: string): string {
  if (!text) return text;
  const first = text.split(/\s+/)[0] ?? '';
  if (first.length > 1 && first === first.toUpperCase() && /[A-Z]/.test(first)) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

export function cueSubject(title: string): string {
  const trimmed = title.trim().replace(/[.!?]+$/, '');
  const m = /^(describe|talk about|tell me about)\s+(.*)$/i.exec(trimmed);
  return m?.[2] ? m[2] : lowerFirst(trimmed);
}

export const EXAMINER_NAME = 'Nimbus';
export const SOUND_CHECK_TEXT = 'This is a sound check. If you can hear this clearly, you are ready to begin.';

/** The whole lines (not yet split), for the coverage test. */
export function examinerLines(topics: readonly PhrasePart1Topic[], cards: readonly PhraseCueCard[]): string[] {
  const lines: string[] = [SOUND_CHECK_TEXT];
  for (const greeting of ['Good morning', 'Good afternoon', 'Good evening']) {
    lines.push(`${greeting}. My name is ${EXAMINER_NAME}, and I'll be your examiner today.`);
  }
  lines.push('Could you tell me your full name, please? And what should I call you?');
  for (const topic of topics) {
    const name = lowerFirst(topic.topic);
    lines.push(`Thank you. Now, in this first part of the test, I'd like to ask you some questions about yourself. Let's talk about ${name}.`);
    lines.push(`Now let's move on to talk about ${name}.`);
    for (const q of topic.questions) lines.push(q.q);
  }
  for (const card of cards) {
    const task = /^describe\b/i.test(card.title) ? `I'd like you to ${lowerFirst(card.title)}` : `Your topic is: ${card.title}`;
    lines.push(
      `Thank you. Now I'm going to give you a topic, and I'd like you to talk about it for one to two minutes. Before you talk, you'll have one minute to think about what you're going to say. You can make some notes if you wish. Here is your topic. ${task}`,
    );
    lines.push("All right? Remember, you have one to two minutes for this, so don't worry if I stop you. I'll tell you when the time is up. Can you start speaking now, please?");
    lines.push(`${card.title.replace(/[\s.!?]*$/, '.')} You should say: ${card.bullets.join(', ')}.`);
    for (const f of card.followUps) lines.push(f, `Thank you. ${f}`);
    if (card.followUps.length > 0) lines.push(card.followUps.join(' '));
    lines.push(`Thank you. We've been talking about ${cueSubject(card.title)}, and I'd like to discuss with you some more general questions related to this.`);
    for (const q of card.part3) lines.push(q.q);
  }
  lines.push('Thank you. That is the end of the speaking test.');
  return lines;
}

/** Every distinct sentence of every examiner line, in a stable order. */
export function examinerSentences(topics: readonly PhrasePart1Topic[], cards: readonly PhraseCueCard[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of examinerLines(topics, cards)) {
    for (const sentence of phraseSentences(line)) {
      if (seen.has(sentence)) continue;
      seen.add(sentence);
      out.push(sentence);
    }
  }
  return out;
}
