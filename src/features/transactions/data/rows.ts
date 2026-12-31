/** Rows of the tables `transactions` and `found`, which have the same columns. */
import { type Currency, Money } from '@/core/money';
import { AMOUNT, amountText, type Reader, type SqlValue, type Writer } from '@/database';

import type { Transaction } from '../domain/transaction';
import type { ListRequest } from '../service/transactions-repository';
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
  edit_state: NonNullable<Transaction['editState']> | null;
}

const COLUMNS =
  'id, account_id, booked_at, description, merchant, category, amount_minor, currency';
const SELECTED = `${COLUMNS.replace('amount_minor', amountText('amount_minor'))}, edit_state`;

const transactionOf = (row: Row): Transaction => ({
  id: row.id,
  accountId: row.account_id,
  bookedAt: new Date(row.booked_at),
  description: row.description,
  merchant: row.merchant,
  category: row.category,
  amount: Money.of(BigInt(row.amount_minor), row.currency),
  ...(row.edit_state !== null && { editState: row.edit_state }),
});

/** After the row with this id, in the same order. The row is there: it is the last one on screen. */
const behind = (table: RowTable, { order, direction }: Selection): string => {
  const compared = order.join(', ');
  const than = `SELECT ${compared} FROM shown_${table} WHERE id = ?`;
  return `(${compared}) ${direction === 'ASC' ? '>' : '<'} (${than})`;
};

export async function selectRows(
  db: Reader,
  table: RowTable,
  selection: Selection,
  { after, limit }: Pick<ListRequest, 'after' | 'limit'>,
): Promise<Transaction[]> {
  const { where, values, order, direction } = selection;
  const rows = await db.all<Row>(
    `SELECT ${SELECTED} FROM shown_${table}
     WHERE ${where} ${after === null ? '' : `AND ${behind(table, selection)}`}
     ORDER BY ${order.map((part) => `${part} ${direction}`).join(', ')} LIMIT ?`,
    [...values, ...(after === null ? [] : [after]), limit],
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
  const tuples = rows.map(() => `(?, ?, ?, ?, ?, ?, ${AMOUNT}, ?)`).join(', ');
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
  await db.run(`INSERT OR REPLACE INTO ${table} (${COLUMNS}) VALUES ${tuples}`, values);
}
