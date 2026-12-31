import { isolateNumbers } from './isolate-numbers';

/** Brackets where the invisible marks are. */
const marked = (text: string) =>
  isolateNumbers(text).replaceAll('\u2066', '[').replaceAll('\u2069', ']');

it.each([
  ['أنفقت 200.17 EUR, 551.29 USD.', 'أنفقت [200.17 EUR], [551.29 USD].'],
  ['من 2026-11-01 إلى 2026-11-30.', 'من [2026-11-01] إلى [2026-11-30].'],
  ['لديك EUR 1,169.90، أي 12%', 'لديك [EUR 1,169.90]، أي [12%]'],
  ['المتبقي €12.40 أو 5 €', 'المتبقي [€12.40] أو [5 €]'],
  ['الرصيد -20.00 EUR', 'الرصيد [-20.00 EUR]'],
  ['أنفقت ٢٠٠ يورو', 'أنفقت [٢٠٠] يورو'],
  // A word is not a currency.
  ['5 EUROPEAN shops', '[5] EUROPEAN shops'],
  ['No number.', 'No number.'],
])('keeps the amounts of %j together', (text, expected) => {
  expect(marked(text)).toBe(expected);
});
