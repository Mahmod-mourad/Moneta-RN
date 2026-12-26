import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryFailure } from '@/api/query-failure';

import { needsHistory, type TransactionFilter } from '../domain/transaction-filter';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';

/** Coming back to the screen sooner than this does not ask the bank again. */
const FRESH_FOR = 30_000;

function useDrawAgain() {
  const queries = useQueryClient();
  return () => queries.invalidateQueries({ queryKey: transactionsKeys.saved });
}

/** Loads older rows while the answer to the filter could be wrong without them. */
function useHistory(filter: TransactionFilter, horizon: Date | null) {
  const service = useTransactions();
  const drawAgain = useDrawAgain();
  const history = useQuery({
    queryKey: transactionsKeys.history(filter),
    queryFn: async ({ signal }) => {
      await service.completeHistory(filter, () => void drawAgain(), signal);
      return true;
    },
    enabled: needsHistory(filter, horizon),
    // The feed can start again after a long time away, and then the history is needed again.
    gcTime: 0,
  });
  return {
    isLoading: history.isFetching,
    hasFailed: !history.isFetching && queryFailure(history.error) !== null,
    retry: () => void history.refetch(),
  };
}

/** Everything that brings rows from the bank into the saved feed. */
export function useFeed(filter: TransactionFilter, isSearching: boolean) {
  const service = useTransactions();
  const queries = useQueryClient();
  const drawAgain = useDrawAgain();

  const status = useQuery({
    queryKey: transactionsKeys.status,
    queryFn: service.status,
    staleTime: Infinity,
  });
  const refresh = useQuery({
    queryKey: transactionsKeys.refresh,
    queryFn: async ({ signal }) => {
      await service.refresh(signal);
      await Promise.all([
        drawAgain(),
        queries.invalidateQueries({ queryKey: transactionsKeys.accounts }),
      ]);
      return true;
    },
    staleTime: FRESH_FOR,
  });
  const older = useMutation({ mutationFn: () => service.loadOlder(), onSuccess: drawAgain });
  const history = useHistory(
    filter,
    isSearching ? null : (status.data?.horizonFor(filter.accountId) ?? null),
  );

  return {
    status: status.data ?? null,
    failure: queryFailure(refresh.error) ?? queryFailure(status.error),
    isRefreshing: refresh.isFetching,
    refresh: refresh.refetch,
    older,
    history,
  };
}
