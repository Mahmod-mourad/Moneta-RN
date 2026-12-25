/** The cases of PortfolioTotalTests.swift in the iOS app, `Packages/Features/Accounts`. */
import { totalInBase } from './demo-rates';
import { type Currency, Money } from './money';

const money = (text: string, currency: Currency) => {
  const parsed = Money.parse(text, currency);
  if (parsed === null) throw new Error(`${text} is no amount`);
  return parsed;
};
const total = (...amounts: [string, Currency][]) =>
  totalInBase(amounts.map(([text, currency]) => money(text, currency))).toDecimalString();

it('is zero without accounts', () => {
  expect(total()).toBe('0.00');
});

it('adds euros as they are', () => {
  expect(total(['10.10', 'EUR'], ['0.20', 'EUR'])).toBe('10.30');
});

it.each<[Currency, string]>([
  ['USD', '92.00'],
  ['AED', '25.00'],
  ['SAR', '24.50'],
  ['EGP', '1.85'],
])('counts 100 %s as %s euros', (currency, expected) => {
  expect(total(['100.00', currency])).toBe(expected);
});

it('rounds the sum once, and not each part', () => {
  // 0.01 AED is a quarter of a cent. Three of them are 0.75 cents, and each alone is none.
  expect(total(['0.01', 'AED'])).toBe('0.00');
  expect(total(['0.01', 'AED'], ['0.01', 'AED'], ['0.01', 'AED'])).toBe('0.01');
});

it('rounds a half away from zero, for a debt too', () => {
  expect(total(['0.02', 'AED'])).toBe('0.01');
  expect(total(['-0.02', 'AED'])).toBe('-0.01');
});

it('takes a debt off', () => {
  expect(total(['100.00', 'EUR'], ['-50.00', 'USD'])).toBe('54.00');
});

it('is exact for amounts that a number cannot hold', () => {
  expect(total(['90071992547409.93', 'EUR'], ['0.01', 'EUR'])).toBe('90071992547409.94');
});
