import { type LocalDay, startOfDay } from './local-day';

export const SORTS = ['newest', 'oldest', 'largest', 'smallest'] as const;
export type TransactionSort = (typeof SORTS)[number];

/** What to show and in which order. `null` leaves a rule out. */
export interface TransactionFilter {
  readonly accountId: string | null;
  /** The first and the last day, both included. */
  readonly from: LocalDay | null;
  readonly through: LocalDay | null;
  /** Empty means all of them. */
  readonly categories: readonly string[];
  /** Minor units, compared without the sign of the amount. */
  readonly minimum: bigint | null;
  readonly maximum: bigint | null;
  readonly sort: TransactionSort;
}

export const NO_FILTER: TransactionFilter = {
  accountId: null,
  from: null,
  through: null,
  categories: [],
  minimum: null,
  maximum: null,
  sort: 'newest',
};

export const isByAmount = (sort: TransactionSort): boolean =>
  sort === 'largest' || sort === 'smallest';

/**
 * Amounts in different currencies are never compared, so the rules about amounts hold only
 * inside one account.
 */
export function normalized(filter: TransactionFilter): TransactionFilter {
  if (filter.accountId !== null) return filter;
  const sort = isByAmount(filter.sort) ? 'newest' : filter.sort;
  return { ...filter, minimum: null, maximum: null, sort };
}

/** How many rules a person has set. */
export function activeRules(filter: TransactionFilter): number {
  const { accountId, from, through, categories, minimum, maximum, sort } = normalized(filter);
  return [
    accountId !== null,
    from !== null || through !== null,
    categories.length > 0,
    minimum !== null || maximum !== null,
    sort !== 'newest',
  ].filter(Boolean).length;
}

/** Whether rows that are not here yet could belong in the answer. */
export function needsHistory(filter: TransactionFilter, horizon: Date | null): boolean {
  if (horizon === null || activeRules(filter) === 0) return false;
  const { sort, from } = normalized(filter);
  // Newest first, and only days that are here already. A bank may book everything of a day at its
  // first moment, so a page can end in the middle of that moment.
  const isInside = sort === 'newest' && from !== null && startOfDay(from) > horizon;
  return !isInside;
}
