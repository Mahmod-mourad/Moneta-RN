/**
 * Ported from the iOS app, `Packages/Core/Tests/CoreTests`: the formatting cases of MoneyTests.swift
 * and MoneyInEveryLanguageTests.swift. German waits for module 11. `arabicEgyptUsesArabicIndicDigits`
 * is not ported: the app's language is `ar`, not `ar-EG`, and CLDR gives `ar` Latin digits.
 * `displayRoundsToTheCurrencyDecimals` has no counterpart: `Money` has no fraction of a minor unit.
 *
 * English is written as ICU (CLDR 49, Node 26) writes it. Arabic has ICU's digits, sign and symbols,
 * and its own direction marks: see `seen`.
 */
import bidiFactory from 'bidi-js';

import { formatMoney, formatMoneyParts } from './format-money';
import { CURRENCIES, type Currency, Money } from './money';

const NBSP = '\u00a0';

const parse = (text: string, currency: Money['currency']) => {
  const value = Money.parse(text, currency);
  if (value === null) throw new Error(`bad test amount ${text}`);
  return value;
};

it.each([
  ['1234.5', 'USD', '$1,234.50'],
  ['10', 'EUR', '€10.00'],
  ['0', 'USD', '$0.00'],
  ['-5', 'USD', '-$5.00'],
  ['123456789.99', 'USD', '$123,456,789.99'],
  ['1234.50', 'EGP', `EGP${NBSP}1,234.50`],
  ['-0.07', 'AED', `-AED${NBSP}0.07`],
  ['1000', 'SAR', `SAR${NBSP}1,000.00`],
] as const)('formats %s %s in English', (amount, currency, expected) => {
  expect(formatMoney(parse(amount, currency), 'en')).toBe(expected);
});

/**
 * What the eye sees from left to right, after the Unicode bidirectional algorithm has run. The
 * order of the characters in the string says nothing about it: ICU's own `US$` came out as `$US`,
 * and as `$-50.75 US` when negative, on both platforms.
 */
const bidi = bidiFactory();
const seen = (text: string): string =>
  bidi
    .getReorderedString(text, bidi.getEmbeddingLevels(text, 'rtl'))
    .replace(/[\u200e\u200f\u2066-\u2069]/g, '')
    .replaceAll(NBSP, ' ');

const SEEN_SYMBOL: Record<Currency, string> = {
  EUR: '€',
  USD: 'US$',
  // Arabic letters run the other way, so their first letter is the last one from the left.
  EGP: '.م.ج',
  AED: '.إ.د',
  SAR: '.س.ر',
};

describe.each(CURRENCIES)('%s in Arabic', (currency) => {
  it.each(['1234.50', '-1234.50'])('reads as one number and one symbol: %s', (amount) => {
    const text = formatMoney(parse(amount, currency), 'ar');
    expect(seen(text)).toBe(`${SEEN_SYMBOL[currency]} ${amount.replace('1234', '1,234')}`);
  });

  it('stays in one piece between Latin words', () => {
    const text = formatMoney(parse('-5', currency), 'ar');
    expect(seen(`من Netflix ${text} Visa`)).toBe(`Visa ${SEEN_SYMBOL[currency]} -5.00 Netflix نم`);
  });
});

it('largeValueKeepsPrecision: groups a value above 2^53 minor units exactly', () => {
  const value = Money.of(9007199254740993n, 'USD');
  expect(formatMoney(value, 'en')).toBe('$90,071,992,547,409.93');
});

describe.each(['en', 'ar'] as const)('in %s', (language) => {
  it.each(CURRENCIES)('anAmountCanBeReadBack: %s', (currency) => {
    for (const amount of ['1234.50', '-1234.50', '0.07', '0.00', '9999999.99']) {
      const text = formatMoney(parse(amount, currency), language);
      const digits = /-?[0-9][0-9,]*\.[0-9]{2}/.exec(text)?.[0].replaceAll(',', '') ?? '';
      // English writes the minus before the symbol, so it can sit apart from the digits.
      const signed = text.includes('-') && !digits.startsWith('-') ? `-${digits}` : digits;
      expect(signed).toBe(amount);
    }
  });

  it('noTwoCurrenciesLookAlike', () => {
    const texts = CURRENCIES.map((currency) => formatMoney(Money.of(500n, currency), language));
    expect(new Set(texts).size).toBe(CURRENCIES.length);
  });
});

it.each([
  ['en', -500n, ['-', '€*', '5.00']],
  ['ar', -500n, [' -5.00', '€*']],
] as const)(
  'marks the currency apart from the number in %s, so it can be drawn smaller',
  (language, minorUnits, expected) => {
    const parts = formatMoneyParts(Money.of(minorUnits, 'EUR'), language);
    const pieces = parts.map((part) => `${seen(part.text)}${part.isCurrency ? '*' : ''}`);
    expect(pieces).toEqual(expected);
  },
);
