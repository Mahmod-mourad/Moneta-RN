import type { Language } from './language';
import type { Currency, Money } from './money';

const NBSP = '\u00a0';
/** Starts a line that has no Arabic letter in it, such as `5.00 €`, from the right. */
const RLM = '\u200f';
const LEFT_TO_RIGHT = '\u2066';
const BY_FIRST_LETTER = '\u2068';
const END = '\u2069';

/** Symbols as CLDR writes them for `en` and `ar`. */
const SYMBOLS: Record<Language, Record<Currency, string>> = {
  en: { EUR: '€', USD: '$', EGP: `EGP${NBSP}`, AED: `AED${NBSP}`, SAR: `SAR${NBSP}` },
  ar: { EUR: '€', USD: 'US$', EGP: 'ج.م.', AED: 'د.إ.', SAR: 'ر.س.' },
};

const group = (digits: string): string => digits.replace(/\B(?=(?:[0-9]{3})+$)/g, ',');

export interface MoneyPart {
  readonly text: string;
  readonly isCurrency: boolean;
}

/**
 * Money as a person reads it, in the pieces that a screen may draw differently. Built from the
 * digits of the decimal string, so no `number` and no rounding are involved. This is the only
 * place that decides how an amount looks.
 *
 * In Arabic the number and the symbol are each isolated from the text around them. Without that,
 * right-to-left order pulls the `$` off `US$` and lets a merchant's Latin name come between an
 * amount and its currency. ICU's own output has the same fault, so using `Intl` would not help.
 */
export function formatMoneyParts(money: Money, language: Language): MoneyPart[] {
  const [whole = '', fraction = ''] = money.toDecimalString().replace('-', '').split('.');
  const amount = `${group(whole)}.${fraction}`;
  const sign = money.isNegative ? '-' : '';
  const symbol = SYMBOLS[language][money.currency];
  if (language === 'ar') {
    return [
      { text: `${RLM}${LEFT_TO_RIGHT}${sign}${amount}${END}${NBSP}`, isCurrency: false },
      { text: `${BY_FIRST_LETTER}${symbol}${END}`, isCurrency: true },
    ];
  }
  return [
    ...(sign === '' ? [] : [{ text: sign, isCurrency: false }]),
    { text: symbol, isCurrency: true },
    { text: amount, isCurrency: false },
  ];
}

export function formatMoney(money: Money, language: Language): string {
  return formatMoneyParts(money, language)
    .map((part) => part.text)
    .join('');
}
