import { useQuery, useQueryClient } from '@tanstack/react-query';

import { queryFailure } from '@/api/query-failure';
import { usePull } from '@/api/use-pull';

import { useAccounts } from './accounts-context';
import { accountsKeys } from './accounts-keys';

/** Coming back to the screen sooner than this does not ask the bank again. */
const FRESH_FOR = 30_000;

/** Shows what is saved at once. The bank's answer is saved first, and then read from there. */
export function useOverview() {
  const service = useAccounts();
  const queries = useQueryClient();
  const saved = useQuery({
    queryKey: accountsKeys.saved,
    queryFn: service.overview,
    staleTime: Infinity,
  });
  const refresh = useQuery({
    queryKey: accountsKeys.refresh,
    queryFn: async ({ signal }) => {
      await service.refresh(signal);
      await queries.invalidateQueries({ queryKey: accountsKeys.saved });
      return true;
    },
    staleTime: FRESH_FOR,
  });
  return {
    overview: saved.data ?? null,
    failure: queryFailure(refresh.error) ?? queryFailure(saved.error),
    isBusy: saved.isPending || refresh.isFetching,
    retry: () => void refresh.refetch(),
    pull: usePull(refresh.refetch),
  };
}
