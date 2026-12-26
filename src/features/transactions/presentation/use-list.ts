import { useInfiniteQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { withDays, withoutDays } from '../domain/day-rows';
import { isByAmount, normalized, type TransactionFilter } from '../domain/transaction-filter';
import type { SearchOutcome } from '../service/transactions-service';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';

/** How many rows are read at once. Each part costs the same, however long the list is. */
const PART = 200;

export interface ListSource {
  readonly filter: TransactionFilter;
  /** `null` for the feed. */
  readonly search: { readonly text: string; readonly in: SearchOutcome['in'] } | null;
}

/** The rows to draw, read from this phone in parts. */
export function useList({ filter, search }: ListSource) {
  const service = useTransactions();
  const { data, error, hasNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: transactionsKeys.list(filter, search),
    queryFn: ({ pageParam: after }) => service.list({ filter, search, after, limit: PART }),
    initialPageParam: null as string | null,
    getNextPageParam: ({ rows, hasMoreSaved }) => (hasMoreSaved ? rows.at(-1)?.id : undefined),
    staleTime: Infinity,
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
    hasMoreSaved: hasNextPage,
    showMore: () => {
      // While the whole list is read again it must go to the end, or its start would stay old.
      void fetchNextPage({ cancelRefetch: false });
    },
  };
}
