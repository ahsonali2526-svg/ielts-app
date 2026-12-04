/**
 * What Nimbus says and how he looks on each step, reacting to the learner's latest choice. Pure (tested).
 */
import type { MascotMood } from '@/graphics/art';
import { dayKey, daysUntil } from '@/lib/dates';
import type { Draft, StepId } from './logic';

export interface NimbusLine {
  mood: MascotMood;
  text: string;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? '';

export function nimbusLine(step: StepId, d: Draft, options: { editing?: boolean; today?: string } = {}): NimbusLine {
  const name = firstName(d.name);
  const today = options.today ?? dayKey();
  switch (step) {
    case 'welcome':
      return options.editing
        ? { mood: 'wave', text: name ? `Welcome back, ${name}! Let's fine-tune your plan.` : "Welcome back! Let's fine-tune your plan." }
        : { mood: 'wave', text: "Hi, I'm Nimbus! I'll be your study buddy all the way to test day." };
    case 'name':
      return name ? { mood: 'happy', text: `Nice to meet you, ${name}!` } : { mood: 'think', text: 'What should I call you? You can skip this.' };
    case 'module':
      if (d.module === 'academic') return { mood: 'read', text: 'Academic it is. Great for university and professional plans.' };
      if (d.module === 'general') return { mood: 'happy', text: 'General Training it is. Perfect for work and moving abroad.' };
      return { mood: 'think', text: 'Which test are you taking? Listening and Speaking are the same in both.' };
    case 'target':
      if (d.targetBand >= 8.5) return { mood: 'wow', text: 'Wow, right near the top! I love the ambition.' };
      if (d.targetBand >= 7.5) return { mood: 'cheer', text: 'Aiming high! That opens a lot of doors.' };
      if (d.targetBand >= 6.5) return { mood: 'proud', text: 'A popular target for universities and visas.' };
      return { mood: 'happy', text: 'A solid, reachable goal. Let us build up to it.' };
    case 'level':
      if (d.currentBand === 'unknown') return { mood: 'think', text: 'No problem. A short placement test can give us a rough idea.' };
      if (typeof d.currentBand === 'number') {
        if (d.currentBand >= d.targetBand) return { mood: 'wink', text: "You're there already! Let's make it rock solid." };
        const gap = d.targetBand - d.currentBand;
        return gap <= 1
          ? { mood: 'cheer', text: `Only ${gap.toFixed(1)} to go. Very doable!` }
          : { mood: 'proud', text: `${gap.toFixed(1)} bands to climb. One step at a time, together.` };
      }
      return { mood: 'think', text: "Where do you think you are now? A guess is fine." };
    case 'date': {
      if (d.notBooked) return { mood: 'happy', text: 'No rush. You can add a date later in Settings.' };
      const left = daysUntil(d.testDate, today);
      if (left === null) return { mood: 'think', text: 'Have you booked your test yet?' };
      if (left < 0) return { mood: 'think', text: 'That date has passed. Pick one from today onwards.' };
      if (left <= 30) return { mood: 'wow', text: `${left} ${left === 1 ? 'day' : 'days'} to go! Let's make every one count.` };
      return { mood: 'happy', text: `${left} days. Plenty of time to grow.` };
    }
    case 'goal':
      if (d.dailyGoalMin === null) return { mood: 'think', text: 'How much time can you give most days? Small and steady wins.' };
      if (d.dailyGoalMin <= 10) return { mood: 'happy', text: 'Little and often works wonders.' };
      if (d.dailyGoalMin <= 20) return { mood: 'cheer', text: 'A great rhythm for steady progress.' };
      if (d.dailyGoalMin <= 30) return { mood: 'proud', text: 'Serious study. Your future self says thanks!' };
      return { mood: 'wow', text: "Big energy! Remember to rest too." };
    case 'plan':
      return { mood: 'cheer', text: name ? `Your plan is ready, ${name}! Let's go.` : "Your plan is ready! Let's go." };
    default:
      return { mood: 'happy', text: '' };
  }
}
