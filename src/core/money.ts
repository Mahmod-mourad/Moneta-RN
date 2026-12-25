/** ISO 4217 codes of the currencies the app supports. */
export const CURRENCIES = ['EUR', 'USD', 'EGP', 'AED', 'SAR'] as const;
export type Currency = (typeof CURRENCIES)[number];

/** One minor unit of `from` is worth `numerator / denominator` minor units of `to`. */
export interface ExchangeRate {
  readonly from: Currency;
  readonly to: Currency;
  readonly numerator: bigint;
  readonly denominator: bigint;
}

/** Mixing currencies is a bug in the caller, so it throws. */
export class CurrencyMismatchError extends Error {
  constructor(expected: Currency, actual: Currency) {
    super(`Currency mismatch: expected ${expected}, got ${actual}`);
    this.name = 'CurrencyMismatchError';
  }
}

/** Every supported currency has two decimals. */
const DECIMALS = 2;
const MINOR_PER_UNIT = 100n;
/** Optional minus, ASCII digits, at most two decimals. The length limit stops oversized input. */
const DECIMAL_STRING = /^(-?)([0-9]{1,18})(?:\.([0-9]{1,2}))?$/;

const abs = (value: bigint): bigint => (value < 0n ? -value : value);

/**
 * The rounding rule of the app: to the nearest minor unit, halves away from zero.
 * `denominator` is positive.
 */
function divideRounded(numerator: bigint, denominator: bigint): bigint {
  const quotient = numerator / denominator; // bigint division cuts towards zero
  const remainder = numerator % denominator;
  if (abs(remainder) * 2n < denominator) return quotient;
  return numerator < 0n ? quotient - 1n : quotient + 1n;
}

/** An amount in one currency, kept as a whole number of minor units. Never a `number`. */
export class Money {
  private constructor(
    readonly minorUnits: bigint,
    readonly currency: Currency,
  ) {}

  static of(minorUnits: bigint, currency: Currency): Money {
    return new Money(minorUnits, currency);
  }

  /** Reads a server amount such as "-12.50". Anything else is null, never cut short. */
  static parse(text: string, currency: Currency): Money | null {
    const match = DECIMAL_STRING.exec(text);
    if (match === null) return null;
    const [, sign, whole = '', fraction = ''] = match;
    const minorUnits = BigInt(whole) * MINOR_PER_UNIT + BigInt(fraction.padEnd(DECIMALS, '0'));
    return new Money(sign === '-' ? -minorUnits : minorUnits, currency);
  }

  get isZero(): boolean {
    return this.minorUnits === 0n;
  }

  get isNegative(): boolean {
    return this.minorUnits < 0n;
  }

  /** The amount as the network writes it, such as "-12.50". */
  toDecimalString(): string {
    const digits = abs(this.minorUnits)
      .toString()
      .padStart(DECIMALS + 1, '0');
    const sign = this.isNegative ? '-' : '';
    return `${sign}${digits.slice(0, -DECIMALS)}.${digits.slice(-DECIMALS)}`;
  }

  add(other: Money): Money {
    this.requireCurrency(other.currency);
    return new Money(this.minorUnits + other.minorUnits, this.currency);
  }

  subtract(other: Money): Money {
    return this.add(other.negate());
  }

  negate(): Money {
    return new Money(-this.minorUnits, this.currency);
  }

  compare(other: Money): -1 | 0 | 1 {
    this.requireCurrency(other.currency);
    if (this.minorUnits === other.minorUnits) return 0;
    return this.minorUnits < other.minorUnits ? -1 : 1;
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.minorUnits === other.minorUnits;
  }

  /** Converts and rounds once, with the rule of `divideRounded`. */
  convert(rate: ExchangeRate): Money {
    this.requireCurrency(rate.from);
    if (rate.numerator <= 0n || rate.denominator <= 0n) {
      throw new RangeError('An exchange rate is a fraction of two positive whole numbers');
    }
    return new Money(divideRounded(this.minorUnits * rate.numerator, rate.denominator), rate.to);
  }

  private requireCurrency(currency: Currency): void {
    if (currency !== this.currency) throw new CurrencyMismatchError(this.currency, currency);
  }
}

export function sumMoney(values: readonly Money[], currency: Currency): Money {
  return values.reduce((total, value) => total.add(value), Money.of(0n, currency));
}
