import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { withDays, withoutDays } from '../domain/day-rows';
import { isByAmount, normalized, type TransactionFilter } from '../domain/transaction-filter';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';
import type { ShownSearch } from './use-search';

/** How many rows are read at once. Each part costs the same, however long the list is. */
const PART = 200;

export interface ListSource {
  readonly filter: TransactionFilter;
  /** `null` for the feed. */
  readonly search: ShownSearch | null;
}

/** The rows to draw, read from this phone in parts. */
export function useList({ filter, search }: ListSource) {
  const service = useTransactions();
  const queryKey = transactionsKeys.list(filter, search);
  const { data, error, isPlaceholderData, fetchNextPage } = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam: { after } }) => service.list({ filter, search, after, limit: PART }),
    initialPageParam: { after: null as string | null },
    // There is always a next part, because the bank can still send older rows. After an empty one
    // it begins at the same place.
    getNextPageParam: ({ rows }, _parts, { after }) => ({ after: rows.at(-1)?.id ?? after }),
    staleTime: Infinity,
    // The rows of the last answer stay until those of the next one are read. Never the rows of
    // another filter, and never "nothing found" about another text.
    placeholderData: (before, query) => {
      const isSameFilter = query?.queryKey[3].filter === queryKey[3].filter;
      return isSameFilter && before?.pages.some(({ rows }) => rows.length > 0) ? before : undefined;
    },
  });
  const isInOrderOfTime = !isByAmount(normalized(filter).sort);
  const items = useMemo(() => {
    const rows = data?.pages.flatMap((page) => page.rows);
    return rows === undefined ? null : (isInOrderOfTime ? withDays : withoutDays)(rows);
  }, [data, isInOrderOfTime]);
  return {
    /** `null` while they are read for the first time. */
    items,
    error,
    /** Every row that this phone has is in `items`. */
    hasAllSaved: !isPlaceholderData && data?.pages.at(-1)?.hasMoreSaved === false,
    /**
     * Reads what is behind the last row. While the whole list is read again it goes to its end
     * instead, or its start would stay old.
     */
    showMore: () => fetchNextPage({ cancelRefetch: false }),
  };
}
