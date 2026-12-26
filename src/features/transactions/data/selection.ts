/** Turns a filter into the parts of a statement. Values never become part of the text. */
import { places, type SqlValue } from '@/database';

import { startOfDay } from '../domain/local-day';
import {
  normalized,
  type TransactionFilter,
  type TransactionSort,
} from '../domain/transaction-filter';

export interface Selection {
  readonly where: string;
  readonly values: readonly SqlValue[];
  /** What the order compares. The second counts only where the first is the same, and so on. */
  readonly order: readonly string[];
  readonly direction: 'ASC' | 'DESC';
}

type Condition = readonly [sql: string, ...values: SqlValue[]];

// The time and the id settle rows of the same size, so the order is always the same.
const ORDER: Record<TransactionSort, readonly string[]> = {
  newest: ['booked_at', 'id'],
  oldest: ['booked_at', 'id'],
  largest: ['ABS(amount_minor)', 'booked_at', 'id'],
  // The minus turns only the sizes around. Of the same size the newest still comes first.
  smallest: ['-ABS(amount_minor)', 'booked_at', 'id'],
};

function conditionsOf(filter: TransactionFilter): Condition[] {
  const { accountId, from, through, categories, minimum, maximum } = filter;
  const conditions: Condition[] = [];
  if (accountId !== null) conditions.push(['account_id = ?', accountId]);
  if (from !== null) conditions.push(['booked_at >= ?', startOfDay(from).getTime()]);
  if (through !== null) conditions.push(['booked_at < ?', startOfDay(through, 1).getTime()]);
  if (categories.length > 0) {
    conditions.push([`category IN (${places(categories)})`, ...categories]);
  }
  if (minimum !== null) conditions.push(sizeCondition('>=', minimum));
  if (maximum !== null) conditions.push(sizeCondition('<=', maximum));
  return conditions;
}

const sizeCondition = (compare: '>=' | '<=', size: bigint): Condition => [
  `ABS(amount_minor) ${compare} CAST(? AS INTEGER)`,
  String(size),
];

/** What a person typed, anywhere in the text. `%` and `_` mean themselves. */
function textCondition(text: string): Condition {
  const pattern = `%${text.replace(/[\\%_]/g, String.raw`\$&`)}%`;
  const inColumn = (column: string) => String.raw`${column} LIKE ? ESCAPE '\'`;
  const sql = ['description', 'merchant', 'category'].map(inColumn).join(' OR ');
  return [`(${sql})`, pattern, pattern, pattern];
}

export function selectionOf(
  filter: TransactionFilter,
  { text, newerThan }: { text?: string | undefined; newerThan?: Date | null } = {},
): Selection {
  const rules = normalized(filter);
  const conditions = conditionsOf(rules);
  if (text !== undefined) conditions.push(textCondition(text));
  if (newerThan) conditions.push(['booked_at > ?', newerThan.getTime()]);
  return {
    where: conditions.map(([sql]) => sql).join(' AND ') || 'TRUE',
    values: conditions.flatMap(([, ...values]) => values),
    order: ORDER[rules.sort],
    direction: rules.sort === 'oldest' ? 'ASC' : 'DESC',
  };
}
