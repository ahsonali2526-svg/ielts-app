/* A tiny listening script for component tests (real sets are used by content.test.ts). */
import type { ScriptSpeaker } from '../logic/speakers';
import { fakeVoice } from '@/lib/speech/testing';

export const SCENARIO = 'You will hear a woman phoning an arts centre.';

export const SPEAKERS: ScriptSpeaker[] = [
  { id: 'A', name: 'Callum Reid', role: 'Receptionist', gender: 'male', accent: 'british' },
  { id: 'B', name: 'Amara', role: 'Caller', gender: 'female', accent: 'australian' },
];

export const TURNS = [
  { speaker: 'A', text: 'Good afternoon, arts centre.' },
  { speaker: 'B', text: 'Hello, I would like to book the pottery course.' },
  { speaker: 'A', text: 'Of course. It runs on Tuesdays and costs eighty-five pounds.' },
  { speaker: 'B', text: 'Lovely, thank you.' },
];

/** Local voices only, so no keep-alive nudges complicate the timing. */
export const VOICES = [
  fakeVoice('Daniel', 'en-GB'),
  fakeVoice('Karen', 'en-AU'),
  fakeVoice('Samantha', 'en-US'),
  fakeVoice('Moira', 'en-IE'),
];
