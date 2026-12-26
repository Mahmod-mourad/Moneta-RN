import { useQuery, useQueryClient } from '@tanstack/react-query';

import { queryFailure } from '@/api/query-failure';
import { useRefresh } from '@/api/use-refresh';

import { areLoaded, type SavedWindow, statusOf } from '../domain/feed';
import { needsHistory, type TransactionFilter } from '../domain/transaction-filter';
import type { KnownAccounts } from '../service/transactions-service';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';
import { useKnownAccounts } from './use-known-accounts';

/** Loads older rows while the answer to the filter could be wrong without them. */
function useHistory(filter: TransactionFilter, horizon: Date | null, drawAgain: () => unknown) {
  const service = useTransactions();
  const isNeeded = needsHistory(filter, horizon);
  const { error, isFetching, refetch } = useQuery({
    queryKey: transactionsKeys.history(filter),
    queryFn: async ({ signal }) => {
      await service.completeHistory(filter, () => void drawAgain(), signal);
      return true;
    },
    enabled: isNeeded,
    // The feed can start again after a long time away, and then the history is needed again.
    gcTime: 0,
  });
  return {
    isLoading: isFetching,
    hasFailed: !isFetching && queryFailure(error) !== null,
    retry: () => void refetch(),
  };
}

/** Whether the bank never sent the accounts, or the newest page of one that the list is about. */
function isNeverLoaded(
  known: KnownAccounts | null,
  windows: readonly SavedWindow[],
  accountId: string | null,
): boolean {
  if (known === null) return true;
  const ids = known.accounts.map(({ id }) => id);
  return !areLoaded(windows, accountId === null ? ids : ids.filter((id) => id === accountId));
}

/** What this phone has of the feed, and everything that brings more of it from the bank. */
export function useFeed(filter: TransactionFilter, isSearching: boolean) {
  const { accountId } = filter;
  const service = useTransactions();
  const queries = useQueryClient();
  const drawAgain = () => queries.invalidateQueries({ queryKey: transactionsKeys.saved });

  const { known, accounts, error } = useKnownAccounts();
  const windows = useQuery({
    queryKey: transactionsKeys.windows,
    queryFn: service.windows,
    staleTime: Infinity,
  });
  const refresh = useRefresh(transactionsKeys.refresh, async (signal) => {
    try {
      await service.refresh(signal);
    } finally {
      // Also after a failure: the accounts are saved before their transactions are asked for.
      await drawAgain();
    }
  });
  const { updatedAt, hasSkipped, horizon } = statusOf(windows.data ?? [], accountId);
  const isRead = known !== undefined && windows.data !== undefined;
  const readFailure = queryFailure(error) ?? queryFailure(windows.error);
  return {
    failure: refresh.failure ?? readFailure,
    updatedAt,
    isAsking: refresh.isRefreshing,
    again: refresh.refresh,
    accounts,
    isAccountMissing: accountId === null && known?.isComplete === false,
    hasSkipped,
    horizon,
    isRead,
    /** This phone could not be read, or the bank never sent what the list is about. */
    isMissing: readFailure !== null || (isRead && isNeverLoaded(known, windows.data, accountId)),
    history: useHistory(filter, isSearching ? null : horizon, drawAgain),
  };
}
