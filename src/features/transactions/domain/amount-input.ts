import { type Currency, Money } from '@/core/money';

const ARABIC_ZERO = '٠'.charCodeAt(0);

/**
 * A size that a person typed, in minor units. `null` for an empty field, `invalid` for anything
 * that is not an amount. Arabic digits and a comma are read too, because keyboards have them.
 */
export function readSize(text: string, currency: Currency): bigint | null | 'invalid' {
  const plain = text
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - ARABIC_ZERO))
    .replace(/[,٫]/g, '.');
  if (plain === '') return null;
  const money = Money.parse(plain, currency);
  return money === null || money.isNegative ? 'invalid' : money.minorUnits;
}
