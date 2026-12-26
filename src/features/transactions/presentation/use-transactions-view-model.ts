import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import { queryFailure } from '@/api/query-failure';
import { usePull } from '@/api/use-pull';

import { activeRules } from '../domain/transaction-filter';
import { useFilter } from './filter-context';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';
import { useFeed } from './use-feed';
import { useList } from './use-list';
import { useSearch } from './use-search';

export function useAccountList() {
  const service = useTransactions();
  const { data } = useQuery({
    queryKey: transactionsKeys.accounts,
    queryFn: ({ signal }) => service.accounts(signal),
    staleTime: Infinity,
  });
  return useMemo(() => data ?? [], [data]);
}

export function useTransactionsViewModel() {
  const [typed, setTyped] = useState('');
  const { filter, clear } = useFilter();
  const search = useSearch(typed);
  const feed = useFeed(filter, search.isActive);
  const { shown } = search;
  const source = { filter, search: shown && { text: shown.text, in: shown.in } };
  const list = useList(source);

  const isPlainFeed = !search.isActive && activeRules(filter) === 0;
  const canLoadOlder = isPlainFeed && !list.hasMoreSaved && feed.status?.hasMoreAtBank === true;
  /** The end of the list comes near. Called many times. */
  const nearEnd = () => {
    if (list.hasMoreSaved) list.showMore();
    // After a failure only the button asks again, not every row that comes into view.
    else if (canLoadOlder && !feed.older.isPending && !feed.older.isError) feed.older.mutate();
  };
  return {
    setTyped,
    filter,
    clearFilter: clear,
    search,
    feed,
    list,
    failure: feed.failure ?? queryFailure(list.error),
    canLoadOlder,
    nearEnd,
    pull: usePull(feed.refresh),
  };
}

export type TransactionsViewModel = ReturnType<typeof useTransactionsViewModel>;
