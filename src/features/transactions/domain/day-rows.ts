import { type LocalDay, localDay } from './local-day';
import type { Transaction } from './transaction';

/** The rows of one day stand on one surface, so each knows whether it is at an end of it. */
export interface TransactionItem {
  readonly type: 'transaction';
  readonly transaction: Transaction;
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

export type ListItem =
  { readonly type: 'day'; readonly day: LocalDay; readonly date: Date } | TransactionItem;

/** Puts the day above the rows of each day. The rows must be in order of time. */
export function withDays(rows: readonly Transaction[]): ListItem[] {
  const days = rows.map(({ bookedAt }) => localDay(bookedAt));
  return rows.flatMap((transaction, index): ListItem[] => {
    const day = days[index] ?? '';
    const isFirst = day !== days[index - 1];
    const isLast = day !== days[index + 1];
    const item: ListItem = { type: 'transaction', transaction, isFirst, isLast };
    return isFirst ? [{ type: 'day', day, date: transaction.bookedAt }, item] : [item];
  });
}

/** One surface for all of them, for an order in which the days are mixed. */
export const withoutDays = (rows: readonly Transaction[]): ListItem[] =>
  rows.map((transaction, index) => ({
    type: 'transaction',
    transaction,
    isFirst: index === 0,
    isLast: index === rows.length - 1,
  }));
