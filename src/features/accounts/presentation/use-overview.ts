import { useQuery, useQueryClient } from '@tanstack/react-query';

import { queryFailure } from '@/api/query-failure';
import { usePull } from '@/api/use-pull';
import { useRefresh } from '@/api/use-refresh';

import { useAccounts } from './accounts-context';
import { accountsKeys } from './accounts-keys';

/** Shows what is saved at once. The bank's answer is saved first, and then read from there. */
export function useOverview() {
  const service = useAccounts();
  const queries = useQueryClient();
  const saved = useQuery({
    queryKey: accountsKeys.saved,
    queryFn: service.overview,
    staleTime: Infinity,
  });
  const { failure, isRefreshing, refresh } = useRefresh(accountsKeys.refresh, async (signal) => {
    await service.refresh(signal);
    await queries.invalidateQueries({ queryKey: accountsKeys.saved });
  });
  return {
    /** `undefined` while this phone is read, `null` when the bank was never asked. */
    overview: saved.data,
    failure: failure ?? queryFailure(saved.error),
    isRefreshing,
    retry: () => void refresh(),
    pull: usePull(refresh),
  };
}

export type OverviewModel = ReturnType<typeof useOverview>;
