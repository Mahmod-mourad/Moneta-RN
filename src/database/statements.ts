/** Small pieces of statements that every feature needs. */

/** The largest whole number that a column holds. */
const LARGEST = 2n ** 63n - 1n;

/** An amount that does not fit would be saved as another one. */
export const fitsColumn = (minorUnits: bigint): boolean =>
  minorUnits <= LARGEST && minorUnits >= -LARGEST;

/** Selects an amount as text. As a `number`, large ones would lose their last digits. */
export const amountText = (column: string): string => `CAST(${column} AS TEXT) AS ${column}`;

/** The placeholder for an amount that is given as text. */
export const AMOUNT = 'CAST(? AS INTEGER)';

/** `?, ?, ?`, one for each value of a list. */
export const places = (values: readonly unknown[]): string => values.map(() => '?').join(', ');
