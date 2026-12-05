/**
 * Last touches to a line before Piper reads it (after the app's own `normaliseForSpeech`), for things its
 * phonemiser (espeak-ng) reads the wrong way in British English:
 *   "£12.50" -> "12 pounds 50"    (espeak says "pound twelve point five zero")
 *   "£46"    -> "46 pounds"       (espeak says "pound forty-six")
 *   "1999"   -> "19 99"           (a year: "nineteen ninety-nine", not "one thousand nine hundred and ...")
 *   "1905"   -> "19 oh 5", "1900" -> "19 hundred", "1990s" -> "19 90s"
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

function year(century: string, rest: string): string {
  if (rest === '00') return `${century} hundred`;
  if (rest.startsWith('0')) return `${century} oh ${rest.charAt(1)}`;
  return `${century} ${rest}`;
}

export function speakable(text: string): string {
  let t = text;
  t = t.replace(/([£$€])\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?![\d])/g, (_m, symbol: string, whole: string, fraction: string | undefined) => money(symbol, whole, fraction));
  t = t.replace(/(^|[^\d.,£$€:\w])(1[1-9]|20)(\d{2})(?![\d%]|[.,]\d|:\d|s?[A-Za-rt-z])/g, (m, lead: string, century: string, rest: string) => {
    if (century === '20' && Number(rest) < 10) return m; // "two thousand and five" is right as it is
    return `${lead}${year(century, rest)}`;
  });
  return t;
}
