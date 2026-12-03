/** Letters: split greeting, body and sign-off, read the register from the greeting and check the sign-off fits. */
import { GREETING_ANY, GREETING_FORMAL, GREETING_SEMI, SIGNOFF, SIGNOFF_FORMAL, SIGNOFF_INFORMAL_STRONG, SIGNOFF_SEMI } from './lexicon';
import { lineSpans } from './text';
import type { LetterSignals, LetterTone } from './types';

export interface LetterFrame {
  /** The letter body: between the greeting and the sign-off. */
  body: string;
  signals: LetterSignals;
}

function greetingRegister(greeting: string | null): LetterTone | null {
  if (!greeting) return null;
  if (GREETING_FORMAL.test(greeting)) return 'formal';
  if (GREETING_SEMI.test(greeting)) return 'semi-formal';
  return 'informal';
}

function matchSignOff(register: LetterTone | null, greeting: string | null, signOff: string | null): Pick<LetterSignals, 'match' | 'matchNote'> {
  if (!register || !signOff) return { match: 'unknown', matchNote: null };
  const strongInformal = SIGNOFF_INFORMAL_STRONG.test(signOff);
  const formal = SIGNOFF_FORMAL.test(signOff);
  const semi = SIGNOFF_SEMI.test(signOff);
  const casual = !formal && !semi;
  if (register === 'formal') {
    // A formal letter to a named reader ("Dear Dr Banerjee") ends "Yours sincerely"; to an unnamed one, "Yours faithfully".
    const named = greeting !== null && GREETING_SEMI.test(greeting);
    const expected = named ? 'Yours sincerely' : 'Yours faithfully';
    const opens = greeting ? `a letter that opens "${greeting}"` : 'a formal letter';
    if (casual) return { match: 'warn', matchNote: `"${signOff}" is too friendly for ${opens}. Use "${expected}".` };
    if (named) {
      if (formal) return { match: 'info', matchNote: `When you name the reader, "Yours sincerely" is the usual ending. "Yours faithfully" is for "Dear Sir or Madam".` };
      return { match: 'ok', matchNote: null };
    }
    if (!formal) return { match: 'info', matchNote: 'In British convention, a letter to an unnamed reader ends "Yours faithfully".' };
    return { match: 'ok', matchNote: null };
  }
  if (register === 'semi-formal') {
    if (strongInformal) return { match: 'warn', matchNote: `"${signOff}" is too casual for a letter to someone you address by surname. Try "Yours sincerely" or "Kind regards".` };
    if (formal) return { match: 'info', matchNote: 'When you know the reader\'s name, "Yours sincerely" or "Kind regards" is the usual ending.' };
    if (casual) return { match: 'info', matchNote: '"Best wishes" can sound a little personal here. "Kind regards" is a safe choice.' };
    return { match: 'ok', matchNote: null };
  }
  if (formal) return { match: 'warn', matchNote: '"Yours faithfully" is far too stiff for a letter to a friend. Try "Best wishes" or "See you soon".' };
  if (semi && /^yours/i.test(signOff)) return { match: 'info', matchNote: '"Yours sincerely" sounds formal for a friend. "Best wishes" or "Take care" fits better.' };
  return { match: 'ok', matchNote: null };
}

/** Split a letter into greeting, body and sign-off, and check that they fit together. */
export function frameLetter(text: string, tone: LetterTone | undefined, purposeTest: (body: string, register: LetterTone | null) => boolean): LetterFrame {
  const lines = lineSpans(text);
  const first = lines[0];
  const greetingLine = first && first.text.length <= 80 && GREETING_ANY.test(first.text) ? first : null;
  let signLine: (typeof lines)[number] | null = null;
  for (let i = lines.length - 1; i >= Math.max(greetingLine ? 1 : 0, lines.length - 4); i -= 1) {
    const line = lines[i];
    if (line && line.text.length <= 40 && SIGNOFF.test(line.text)) {
      signLine = line;
      break;
    }
  }
  const body = text.slice(greetingLine ? greetingLine.end : 0, signLine ? signLine.start : text.length);
  const greeting = greetingLine ? greetingLine.text.replace(/[,:]\s*$/, '') : null;
  const signOff = signLine ? signLine.text.replace(/[,.!]\s*$/, '') : null;
  const register = tone ?? greetingRegister(greeting);
  const opensWithName = register !== 'informal' && /^(?:[Mm]y name is|I am (?!writing\b|contacting\b)[A-Z][a-z]+\b)/.test(body.trim());
  return {
    body,
    signals: { greeting, signOff, register, ...matchSignOff(register, greeting, signOff), purposeEarly: purposeTest(body, register), opensWithName },
  };
}
