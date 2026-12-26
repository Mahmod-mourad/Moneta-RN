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

/** Rows as they were read, one part after the other. A part never changes. */
type Part = readonly Transaction[];

/** Whether the first and the last day of a part go on in the parts beside it. */
interface Cut {
  readonly atTop: boolean;
  readonly atEnd: boolean;
}

function group(rows: Part, cut: Cut): ListItem[] {
  const days = rows.map(({ bookedAt }) => localDay(bookedAt));
  return rows.flatMap((transaction, index): ListItem[] => {
    const day = days[index] ?? '';
    const isFirst = index === 0 ? !cut.atTop : day !== days[index - 1];
    const isLast = index === rows.length - 1 ? !cut.atEnd : day !== days[index + 1];
    const item: ListItem = { type: 'transaction', transaction, isFirst, isLast };
    return isFirst ? [{ type: 'day', day, date: transaction.bookedAt }, item] : [item];
  });
}

const grouped = new WeakMap<Part, { readonly cut: Cut; readonly items: readonly ListItem[] }>();

function groupOnce(rows: Part, cut: Cut): readonly ListItem[] {
  const known = grouped.get(rows);
  if (known?.cut.atTop === cut.atTop && known.cut.atEnd === cut.atEnd) return known.items;
  const items = group(rows, cut);
  grouped.set(rows, { cut, items });
  return items;
}

const isSameDay = (one: Transaction | undefined, other: Transaction | undefined): boolean =>
  one !== undefined && other !== undefined && localDay(one.bookedAt) === localDay(other.bookedAt);

/**
 * Puts the day above the rows of each day. The rows must be in order of time.
 *
 * Each part is grouped once. Otherwise every new part at the end of a long list would cost more
 * than the one before, while somebody scrolls.
 */
export function withDays(parts: readonly Part[]): ListItem[] {
  const filled = parts.filter((rows) => rows.length > 0);
  return filled.flatMap((rows, index) =>
    groupOnce(rows, {
      atTop: isSameDay(filled[index - 1]?.at(-1), rows[0]),
      atEnd: isSameDay(rows.at(-1), filled[index + 1]?.[0]),
    }),
  );
}

/** One surface for all of them, for an order in which the days are mixed. */
export const withoutDays = (parts: readonly Part[]): ListItem[] =>
  parts.flat().map((transaction, index, rows) => ({
    type: 'transaction',
    transaction,
    isFirst: index === 0,
    isLast: index === rows.length - 1,
  }));
