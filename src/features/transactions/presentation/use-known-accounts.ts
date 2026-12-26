import { useQuery } from '@tanstack/react-query';

import type { FeedAccount } from '../service/transactions-service';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';

const NONE: readonly FeedAccount[] = [];

/** The accounts of the person, read from this phone. */
export function useKnownAccounts() {
  const service = useTransactions();
  const { data, error } = useQuery({
    queryKey: transactionsKeys.accounts,
    queryFn: service.accounts,
    staleTime: Infinity,
  });
  return {
    /** `undefined` while they are read, `null` when the bank was never asked. */
    known: data,
    accounts: data?.accounts ?? NONE,
    error,
  };
}
