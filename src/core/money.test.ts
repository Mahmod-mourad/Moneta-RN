/**
 * Ported from the iOS app, `Packages/Core/Tests/CoreTests`: MoneyArithmeticTests.swift and the
 * arithmetic cases of MoneyTests.swift. The test names follow the Swift ones.
 *
 * Where the answer differs: iOS holds a `Decimal` with any number of decimals, so it has `rounded()`
 * and a conversion at full precision (`convertsAtFullPrecision`). Here `Money` is whole minor units,
 * so the only rounding is inside `convert`, and `fractionsOfACentHaveNoMinorUnits` and
 * `tooLargeForMinorUnitsIsNil` have no counterpart.
 */
import { CURRENCIES, CurrencyMismatchError, type ExchangeRate, Money, sumMoney } from './money';

const money = (minorUnits: bigint, currency: Money['currency'] = 'EUR') =>
  Money.of(minorUnits, currency);

const rate = (numerator: bigint, denominator: bigint): ExchangeRate => ({
  from: 'USD',
  to: 'EUR',
  numerator,
  denominator,
});

it('supports the five currencies of the mock bank', () => {
  expect(CURRENCIES).toEqual(['EUR', 'USD', 'EGP', 'AED', 'SAR']);
});

describe('parsing a server amount', () => {
  it.each([
    ['0', 0n],
    ['12.50', 1250n],
    ['12.5', 1250n],
    ['-12.50', -1250n],
    ['-0.05', -5n],
    ['0.01', 1n],
    ['123456789012.99', 12345678901299n],
  ])('parsesAServerAmount: %s', (text, minorUnits) => {
    expect(Money.parse(text, 'EUR')?.minorUnits).toBe(minorUnits);
  });

  it.each([
    '',
    ' 1',
    '1 ',
    '1\n',
    '1,50',
    '1.',
    '.5',
    '1.234',
    '1e3',
    '0x10',
    'abc',
    '12abc',
    '١٢',
    '+1',
    '--1',
    '-',
    'NaN',
    '1234567890123456789',
  ])('refusesAnythingElse: %j', (text) => {
    expect(Money.parse(text, 'EUR')).toBeNull();
  });
});

describe('printing a decimal string', () => {
  it.each([
    [0n, '0.00'],
    [7n, '0.07'],
    [-5n, '-0.05'],
    [1250n, '12.50'],
    [-123456n, '-1234.56'],
  ])('prints %s minor units as %s', (minorUnits, text) => {
    expect(money(minorUnits).toDecimalString()).toBe(text);
  });

  it.each(['0', '12.50', '-12.50', '0.01', '99999999999.99'])(
    'survives the way to minor units and back: %s',
    (text) => {
      const parsed = Money.parse(text, 'USD');
      const again = Money.parse(parsed?.toDecimalString() ?? '', 'USD');
      expect(parsed).not.toBeNull();
      expect(again).toEqual(parsed);
    },
  );
});

describe('values above 2^53 minor units', () => {
  const big = '90071992547409.93'; // 2^53 + 1 minor units: a `number` cannot hold it

  it('parses, adds and prints them exactly', () => {
    const parsed = Money.parse(big, 'EGP');
    expect(parsed?.minorUnits).toBe(9007199254740993n);
    expect(parsed?.add(money(1n, 'EGP')).toDecimalString()).toBe('90071992547409.94');
  });

  it('converts them exactly', () => {
    const converted = money(9007199254740993n, 'USD').convert(rate(3n, 1n));
    expect(converted.minorUnits).toBe(27021597764222979n);
  });
});

describe('arithmetic', () => {
  it('adds amounts of one currency', () => {
    expect(money(100n).add(money(200n))).toEqual(money(300n));
  });

  it('refuses to add mixed currencies', () => {
    expect(() => money(100n).add(money(200n, 'USD'))).toThrow(CurrencyMismatchError);
  });

  it('subtracts amounts of one currency only', () => {
    expect(money(500n).subtract(money(700n))).toEqual(money(-200n));
    expect(() => money(500n).subtract(money(100n, 'USD'))).toThrow(CurrencyMismatchError);
  });

  it('negates and keeps the original', () => {
    const five = money(500n);
    expect(five.negate()).toEqual(money(-500n));
    expect(five.minorUnits).toBe(500n);
  });

  it('knows zero and negative', () => {
    expect(money(0n).isZero).toBe(true);
    expect(money(0n).isNegative).toBe(false);
    expect(money(-500n).isNegative).toBe(true);
    expect(money(-500n).isZero).toBe(false);
  });

  it.each([
    [1n, 2n, -1],
    [2n, 2n, 0],
    [3n, 2n, 1],
    [-3n, 2n, -1],
  ])('compares %s with %s as %s', (left, right, expected) => {
    expect(money(left).compare(money(right))).toBe(expected);
  });

  it('refuses to compare mixed currencies', () => {
    expect(() => money(1n).compare(money(1n, 'USD'))).toThrow(CurrencyMismatchError);
  });

  it('is never equal across currencies', () => {
    expect(money(1n).equals(money(1n))).toBe(true);
    expect(money(1n).equals(money(1n, 'USD'))).toBe(false);
  });

  it('sums one currency and refuses a mix', () => {
    const items = [money(10n), money(20n)];
    expect(sumMoney(items, 'EUR')).toEqual(money(30n));
    expect(sumMoney([], 'EUR')).toEqual(money(0n));
    expect(() => sumMoney([...items, money(100n, 'USD')], 'EUR')).toThrow(CurrencyMismatchError);
  });

  it('does not drift as a number does', () => {
    const sum = Money.parse('0.1', 'USD')?.add(money(20n, 'USD'));
    expect(sum?.toDecimalString()).toBe('0.30');
  });
});

describe('conversion', () => {
  // rounds halves away from zero: the rule is applied once, to the converted minor units.
  it.each([
    [25n, 2n, 13n], // 12.5 -> 13
    [-25n, 2n, -13n], // -12.5 -> -13
    [1249n, 100n, 12n], // 12.49 -> 12
    [-1249n, 100n, -12n],
    [1251n, 100n, 13n],
    [5n, 1n, 5n], // already whole
    [1n, 3n, 0n],
    [2n, 3n, 1n],
    [-2n, 3n, -1n],
  ])('rounds halves away from zero: %s / %s -> %s', (amount, denominator, expected) => {
    const converted = money(amount, 'USD').convert(rate(1n, denominator));
    expect(converted).toEqual(money(expected, 'EUR'));
  });

  it('multiplies before it divides, so nothing is lost on the way', () => {
    expect(money(10_000n, 'USD').convert(rate(925n, 1000n))).toEqual(money(9250n));
  });

  it('refuses a rate for another currency', () => {
    expect(() => money(100n, 'AED').convert(rate(1n, 1n))).toThrow(CurrencyMismatchError);
  });

  it.each([
    [0n, 1n],
    [-1n, 1n],
    [1n, 0n],
    [1n, -1n],
  ])('refuses the rate %s / %s', (numerator, denominator) => {
    expect(() => money(100n, 'USD').convert(rate(numerator, denominator))).toThrow(RangeError);
  });
});
