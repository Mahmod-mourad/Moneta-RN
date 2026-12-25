/** Rows of the tables `transactions` and `found`, which have the same columns. */
import { type Currency, Money } from '@/core/money';
import { AMOUNT, amountText, type Reader, type SqlValue, type Writer } from '@/database';

import type { Transaction } from '../domain/transaction';
import type { Selection } from './selection';

export type RowTable = 'transactions' | 'found';

interface Row {
  id: string;
  account_id: string;
  booked_at: number;
  description: string;
  merchant: string;
  category: string;
  amount_minor: string;
  currency: Currency;
}

const COLUMNS =
  'id, account_id, booked_at, description, merchant, category, amount_minor, currency';
const SELECTED = COLUMNS.replace('amount_minor', amountText('amount_minor'));

const transactionOf = (row: Row): Transaction => ({
  id: row.id,
  accountId: row.account_id,
  bookedAt: new Date(row.booked_at),
  description: row.description,
  merchant: row.merchant,
  category: row.category,
  amount: Money.of(BigInt(row.amount_minor), row.currency),
});

export async function selectRows(
  db: Reader,
  table: RowTable,
  { where, order, values }: Selection,
  limit: number,
): Promise<Transaction[]> {
  const rows = await db.all<Row>(
    `SELECT ${SELECTED} FROM ${table} WHERE ${where} ORDER BY ${order} LIMIT ?`,
    [...values, limit],
  );
  return rows.map(transactionOf);
}

/** In one statement, because each one is a trip to the native side. */
export async function saveRows(
  db: Writer,
  table: RowTable,
  rows: readonly Transaction[],
): Promise<void> {
  if (rows.length === 0) return;
  const places = rows.map(() => `(?, ?, ?, ?, ?, ?, ${AMOUNT}, ?)`).join(', ');
  const values = rows.flatMap((row): SqlValue[] => [
    row.id,
    row.accountId,
    row.bookedAt.getTime(),
    row.description,
    row.merchant,
    row.category,
    String(row.amount.minorUnits),
    row.amount.currency,
  ]);
  await db.run(`INSERT OR REPLACE INTO ${table} (${COLUMNS}) VALUES ${places}`, values);
}

/** `?, ?, ?` for a list of values. */
export const places = (values: readonly unknown[]): string => values.map(() => '?').join(', ');
