const LEFT_TO_RIGHT = '\u2066';
const END = '\u2069';

/** A number, an amount with its currency on either side, a day such as 2026-11-30, or a time. */
const NUMBER =
  /(?:\p{Sc}|[A-Z]{3}[ \u00a0])?[-+]?\p{Nd}(?:[\p{Nd}.,:/-]*\p{Nd})?(?:%|[ \u00a0]?(?:\p{Sc}|[A-Z]{3}\b))?/gu;

/**
 * For words that were written elsewhere. In an Arabic sentence the phone orders the pieces of
 * "200.17 EUR, 551.29 USD" from the right one by one, and then 200.17 stands beside USD. Here each
 * amount becomes one piece that nothing can come into. `formatMoney` does this for our own amounts.
 */
export const isolateNumbers = (text: string): string =>
  text.replace(NUMBER, (number) => `${LEFT_TO_RIGHT}${number}${END}`);
