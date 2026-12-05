/**
 * Last touches to a line before Piper reads it (after the app's own `normaliseForSpeech`), for things its
 * phonemiser (espeak-ng) reads the wrong way in British English:
 *   "£12.50" -> "12 pounds 50"    (espeak says "pound twelve point five zero")
 *   "£46"    -> "46 pounds"       (espeak says "pound forty-six")
 *   "1999"   -> "19 99"           (a year: "nineteen ninety-nine", not "one thousand nine hundred and ...")
 *   "1905"   -> "19 oh 5", "1900" -> "19 hundred"
 *   "1850s"  -> "18 fifties"     (espeak says "eighteen fifty z" for "18 50s"), "1900s" -> "19 hundreds", "70s" -> "seventies"
 *   "9:00"   -> "9 o'clock"      (espeak says "nine zero zero"), "9:00 am" -> "9 am", "13:00" -> "13 hundred"
 *   "sixty-five" -> "sixty five"  (said as one word, recognisers and listeners hear "six to five")
 *   "D, E, V, E, R, E, double L" -> "D. E. V. E. R. E. Double L."   (each letter on its own, with a pause, as an
 *                                    examiner dictates; "A dot T" -> "A. Dot. T." so the A is not read "uh")
 * Four-digit numbers in the content are years (quantities are written with a comma, "1,700"), so any 1100 to 1999
 * or 2010 to 2099 not inside a longer number is read as a year.
 */

const CURRENCIES: Record<string, [one: string, many: string, cent: string]> = {
  '£': ['pound', 'pounds', 'p'],
  $: ['dollar', 'dollars', 'cents'],
  '€': ['euro', 'euros', 'cents'],
};

function money(symbol: string, whole: string, fraction: string | undefined): string {
  const names = CURRENCIES[symbol];
  if (!names) return `${symbol}${whole}`;
  const [one, many, cent] = names;
  const units = Number(whole.replace(/,/g, ''));
  const cents = fraction ? Number(fraction.padEnd(2, '0')) : 0;
  if (units === 0 && cents > 0) return `${cents} ${cent}`;
  const main = `${whole} ${units === 1 ? one : many}`;
  return cents > 0 ? `${main} ${cents}` : main;
}

const DECADES = ['hundreds', 'tens', 'twenties', 'thirties', 'forties', 'fifties', 'sixties', 'seventies', 'eighties', 'nineties'];

/** "1850s" -> "18 fifties", "2000s" -> "two thousands", "70s" -> "seventies" (an apostrophe before it is dropped). */
function decade(lead: string, century: string | undefined, digit: string): string {
  const name = DECADES[Number(digit)] ?? '';
  if (!century) return `${lead}${name}`;
  if (century === '20' && digit === '0') return `${lead}two thousands`;
  return `${lead}${century} ${name}`;
}

/** "9:00" -> "9 o'clock", "9:00 am" -> "9 am", "13:00" -> "13 hundred" (the 24-hour clock, read the British way). */
function onTheHour(hour: string, ampm: string | undefined): string {
  if (ampm) return `${hour}${ampm}`;
  const h = Number(hour);
  return h === 0 || h >= 13 ? `${hour} hundred` : `${hour} o'clock`;
}

function year(century: string, rest: string): string {
  if (rest === '00') return `${century} hundred`;
  if (rest.startsWith('0')) return `${century} oh ${rest.charAt(1)}`;
  return `${century} ${rest}`;
}

const TENS = 'twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety';
const NUMBER_HYPHEN = new RegExp(String.raw`\b(${TENS})-(?=\p{L})`, 'giu');

/** One spelled item as normaliseForSpeech leaves it: a capital letter or a digit, maybe "double L" / "triple 0". */
const SPELL_ITEM = String.raw`(?:(?:[Dd]ouble|[Tt]riple) )?[A-Z0-9]`;
const SPELLED_RUN = new RegExp(String.raw`(^|[^\p{L}\p{N}'])(${SPELL_ITEM}(?:(?:, | dot )${SPELL_ITEM})+)(?![\p{L}\p{N}'])`, 'gu');

/** "D, E, V, E, R, E, double L" -> "D. E. V. E. R. E. Double L" (three items or more, or with a double, and a letter). */
function spellRun(match: string, lead: string, run: string): string {
  const items = run.split(/(, | dot )/);
  const out: string[] = [];
  items.forEach((item, i) => {
    if (i % 2 === 1) {
      if (item === ' dot ') out.push('Dot');
      return;
    }
    out.push(item.replace(/^(double|triple) /i, (_m, word: string) => `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()} `));
  });
  const letters = out.filter((x) => x !== 'Dot');
  const doubled = letters.some((x) => x.includes(' '));
  if (!letters.some((x) => /[A-Z]$/.test(x)) || (letters.length < 3 && !doubled)) return match;
  return `${lead}${out.join('. ')}`;
}

export function speakable(text: string): string {
  let t = text;
  t = t.replace(NUMBER_HYPHEN, '$1 ');
  t = t.replace(SPELLED_RUN, spellRun);
  t = t.replace(/([£$€])\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?![\d])/g, (_m, symbol: string, whole: string, fraction: string | undefined) => money(symbol, whole, fraction));
  t = t.replace(/\b(\d{1,2}):00(?!\d)(\s?[ap]\.?m\.?(?![a-z]))?/gi, (_m, hour: string, ampm: string | undefined) => onTheHour(hour, ampm));
  t = t.replace(/(^|[^\d.,£$€:\w'])'?(1[0-9]|20)?([1-9]|(?<=\d)0)0s\b/g, (m, lead: string, century: string | undefined, digit: string) =>
    century || digit !== '0' ? decade(lead, century, digit) : m,
  );
  t = t.replace(/(^|[^\d.,£$€:\w])(1[1-9]|20)(\d{2})(?![\d%]|[.,]\d|:\d|s?[A-Za-rt-z])/g, (m, lead: string, century: string, rest: string) => {
    if (century === '20' && Number(rest) < 10) return m; // "two thousand and five" is right as it is
    return `${lead}${year(century, rest)}`;
  });
  return t;
}
