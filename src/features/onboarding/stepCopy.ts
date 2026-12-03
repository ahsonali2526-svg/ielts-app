/** Heading and subtitle of each step, in plain words. */
import type { StepId } from './logic';

export interface StepCopy {
  title: string;
  subtitle: string;
}

export function stepCopy(step: StepId, editing = false): StepCopy {
  switch (step) {
    case 'welcome':
      return editing
        ? { title: 'Edit your goals', subtitle: 'Change your test, target, date or daily goal. Your progress stays exactly as it is.' }
        : { title: 'Welcome to Cloud Nine', subtitle: 'Free IELTS practice for every skill, with a plan made for you. Setting up takes about a minute.' };
    case 'name':
      return { title: 'What should we call you?', subtitle: 'Optional. Nimbus likes to cheer you on by name.' };
    case 'module':
      return { title: 'Which test are you taking?', subtitle: 'Reading and Writing differ between the two. Listening and Speaking are the same.' };
    case 'target':
      return { title: 'What band are you aiming for?', subtitle: 'Slide to your target. Here is what it means and who asks for it.' };
    case 'level':
      return { title: 'Where are you now?', subtitle: 'Pick a rough band from a past test or your best guess.' };
    case 'date':
      return { title: 'When is your test?', subtitle: 'Optional. A date helps us pace your plan.' };
    case 'goal':
      return { title: 'Pick a daily goal', subtitle: 'How long can you practise on most days? You can change it any time.' };
    case 'plan':
      return editing
        ? { title: 'Your updated plan', subtitle: 'Here is your new plan. Save it to keep going.' }
        : { title: 'Your plan is ready', subtitle: 'Here is where you are, where you are heading, and how we will get there.' };
  }
}
