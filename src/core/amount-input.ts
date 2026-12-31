import { type Currency, Money } from './money';
import { withAsciiDigits } from './typed-text';

/**
 * A size that a person typed, in minor units. `null` for an empty field, `invalid` for anything
 * that is not an amount. Arabic digits and a comma are read too, because keyboards have them.
 */
export function readSize(text: string, currency: Currency): bigint | null | 'invalid' {
  const plain = withAsciiDigits(text.trim()).replace(/[,٫]/g, '.');
  if (plain === '') return null;
  const money = Money.parse(plain, currency);
  return money === null || money.isNegative ? 'invalid' : money.minorUnits;
}
