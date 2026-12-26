import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { withDays, withoutDays } from '../domain/day-rows';
import { isByAmount, normalized, type TransactionFilter } from '../domain/transaction-filter';
import type { SearchOutcome } from '../service/transactions-service';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';

const FIRST_ROWS = 100;

export interface ListSource {
  readonly filter: TransactionFilter;
  /** `null` for the feed. */
  readonly search: { readonly text: string; readonly in: SearchOutcome['in'] } | null;
}

/**
 * The rows to draw, read from this phone. Twice as many are read each time the end comes near, so
 * going through all of them reads each row about twice, however long the list is.
 */
export function useList({ filter, search }: ListSource) {
  const service = useTransactions();
  const key = transactionsKeys.list(filter, search);
  const name = JSON.stringify(key);
  const [reached, setReached] = useState({ name, limit: FIRST_ROWS });
  // Another filter or search starts at the top again.
  const limit = reached.name === name ? reached.limit : FIRST_ROWS;
  const list = useQuery({
    queryKey: [...key, limit],
    queryFn: () => service.list({ filter, search, limit }),
    staleTime: Infinity,
    // The list stays while more of it is read. Under another filter these rows would be wrong.
    placeholderData: (before, query) =>
      JSON.stringify(query?.queryKey.slice(0, -1)) === name ? before : undefined,
  });
  const rows = list.data?.rows;
  const isInOrderOfTime = !isByAmount(normalized(filter).sort);
  const items = useMemo(
    () => (rows === undefined ? null : (isInOrderOfTime ? withDays : withoutDays)(rows)),
    [rows, isInOrderOfTime],
  );
  return {
    /** `null` while they are read for the first time. */
    items,
    error: list.error,
    hasMoreSaved: list.data?.hasMoreSaved === true,
    showMore: () => {
      if (!list.isPlaceholderData) setReached({ name, limit: limit * 2 });
    },
  };
}
