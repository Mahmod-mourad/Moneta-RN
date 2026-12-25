import type { Language } from './language';
import type { Currency, Money } from './money';

const NBSP = '\u00a0';
const RLM = '\u200f';
const LRM = '\u200e';

/** Symbols as CLDR writes them for `en` and `ar`. */
const SYMBOLS: Record<Language, Record<Currency, string>> = {
  en: { EUR: '€', USD: '$', EGP: `EGP${NBSP}`, AED: `AED${NBSP}`, SAR: `SAR${NBSP}` },
  ar: { EUR: '€', USD: 'US$', EGP: `ج.م.${RLM}`, AED: `د.إ.${RLM}`, SAR: `ر.س.${RLM}` },
};

const group = (digits: string): string => digits.replace(/\B(?=(?:[0-9]{3})+$)/g, ',');

/**
 * Money as a person reads it. Built from the digits of the decimal string, so no `number` and no
 * rounding are involved. This is the only place that decides how an amount looks: if a device check
 * shows that Hermes `Intl` is exact, only this function changes.
 */
export function formatMoney(money: Money, language: Language): string {
  const [whole = '', fraction = ''] = money.toDecimalString().replace('-', '').split('.');
  const amount = `${group(whole)}.${fraction}`;
  const symbol = SYMBOLS[language][money.currency];
  if (language === 'ar') {
    const sign = money.isNegative ? `${LRM}-` : '';
    return `${RLM}${sign}${amount}${NBSP}${symbol}`;
  }
  return `${money.isNegative ? '-' : ''}${symbol}${amount}`;
}
