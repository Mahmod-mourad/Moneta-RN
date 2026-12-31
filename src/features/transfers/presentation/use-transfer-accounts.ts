import { useQuery, useQueryClient } from '@tanstack/react-query';

import { queryFailure } from '@/api/query-failure';
import { useRefresh } from '@/api/use-refresh';

import { useTransfers } from './transfers-context';
import { transfersKeys } from './transfers-keys';

/** Shows what is saved at once, and asks the bank for the balances of now. */
export function useTransferAccounts() {
  const { accounts } = useTransfers();
  const queries = useQueryClient();
  const saved = useQuery({
    queryKey: transfersKeys.accounts,
    queryFn: accounts.saved,
    staleTime: Infinity,
  });
  const { failure, isRefreshing, refresh } = useRefresh(transfersKeys.refresh, async (signal) => {
    await accounts.refresh(signal);
    await queries.invalidateQueries({ queryKey: transfersKeys.accounts });
  });
  return {
    /** `undefined` while this phone is read, `null` when the bank was never asked. */
    known: saved.data,
    failure: failure ?? queryFailure(saved.error),
    isRefreshing,
    retry: () => void refresh(),
  };
}

export type AccountsModel = ReturnType<typeof useTransferAccounts>;
