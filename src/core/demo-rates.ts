import { type Currency, Money } from './money';

/** The currency that a total over several accounts is shown in. */
export const BASE_CURRENCY: Currency = 'EUR';

/**
 * Euros for ten thousand of each currency. Fixed for the demo, not market rates, and the screen
 * says so. The mock bank has the same ones.
 */
const EUROS_PER_10_000: Readonly<Record<Currency, bigint>> = {
  EUR: 10_000n,
  USD: 9_200n,
  AED: 2_500n,
  SAR: 2_450n,
  EGP: 185n,
};
const SCALE = 10_000n;

/**
 * Adds amounts of any currency in euros. Each one is added exactly and the sum is rounded once.
 * Rounding each first would make the total depend on how the money is split.
 */
export function totalInBase(amounts: readonly Money[]): Money {
  const scaled = amounts.reduce(
    (sum, money) => sum + money.minorUnits * EUROS_PER_10_000[money.currency],
    0n,
  );
  return Money.of(scaled, BASE_CURRENCY).convert({
    from: BASE_CURRENCY,
    to: BASE_CURRENCY,
    numerator: 1n,
    denominator: SCALE,
  });
}
