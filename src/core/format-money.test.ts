/**
 * Ported from the iOS app, `Packages/Core/Tests/CoreTests`: the formatting cases of MoneyTests.swift
 * and MoneyInEveryLanguageTests.swift. German waits for module 11. `arabicEgyptUsesArabicIndicDigits`
 * is not ported: the app's language is `ar`, not `ar-EG`, and CLDR gives `ar` Latin digits.
 * `displayRoundsToTheCurrencyDecimals` has no counterpart: `Money` has no fraction of a minor unit.
 *
 * The expected strings are what ICU (CLDR 49, Node 26) prints for `en` and `ar`. Whether Hermes on a
 * phone agrees is not tested here.
 */
import { formatMoney, formatMoneyParts } from './format-money';
import { CURRENCIES, Money } from './money';

const NBSP = '\u00a0';
const RLM = '\u200f';
const LRM = '\u200e';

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

it.each([
  ['1234.50', 'EUR', `${RLM}1,234.50${NBSP}€`],
  ['1234.50', 'USD', `${RLM}1,234.50${NBSP}US$`],
  ['1234.50', 'EGP', `${RLM}1,234.50${NBSP}ج.م.${RLM}`],
  ['1234.50', 'AED', `${RLM}1,234.50${NBSP}د.إ.${RLM}`],
  ['-5', 'SAR', `${RLM}${LRM}-5.00${NBSP}ر.س.${RLM}`],
] as const)('formats %s %s in Arabic', (amount, currency, expected) => {
  expect(formatMoney(parse(amount, currency), 'ar')).toBe(expected);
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
  ['ar', -500n, [`${RLM}${LRM}-5.00${NBSP}`, '€*']],
] as const)(
  'marks the currency apart from the number in %s, so it can be drawn smaller',
  (language, minorUnits, expected) => {
    const parts = formatMoneyParts(Money.of(minorUnits, 'EUR'), language);
    expect(parts.map((part) => `${part.text}${part.isCurrency ? '*' : ''}`)).toEqual(expected);
  },
);
