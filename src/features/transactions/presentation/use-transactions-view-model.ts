import { useState } from 'react';

import { queryFailure } from '@/api/query-failure';
import { usePull } from '@/api/use-pull';

import { activeRules } from '../domain/transaction-filter';
import { useFilter } from './filter-context';
import { feedState, type ListState, searchState } from './list-state';
import { useFeed } from './use-feed';
import { useList } from './use-list';
import { useOlder } from './use-older';
import { useSearch } from './use-search';

interface Parts {
  readonly isFiltered: boolean;
  readonly search: ReturnType<typeof useSearch>;
  readonly feed: ReturnType<typeof useFeed>;
  readonly list: ReturnType<typeof useList>;
  readonly older: ReturnType<typeof useOlder>;
}

function stateOf({ isFiltered, search, feed, list, older }: Parts): ListState {
  const { items } = list;
  // A search needs neither the accounts nor the windows of the feed.
  const isRead = items !== null && (search.isActive || feed.isRead);
  const rows = { isRead, hasRows: isRead && items.length > 0 };
  const isUnreadable = list.error !== null;
  if (search.isActive) {
    const { isBusy } = search;
    return searchState({ ...rows, isBusy, hasFailed: search.hasFailed || isUnreadable });
  }
  return feedState({
    ...rows,
    isMissing: feed.isMissing || isUnreadable,
    isRefreshing: feed.isAsking,
    isOnItsWay: older.canLoad || feed.history.isLoading,
    isFiltered,
  });
}

export function useTransactionsViewModel() {
  const [typed, setTyped] = useState('');
  const { filter, clear } = useFilter();
  const isFiltered = activeRules(filter) > 0;
  const search = useSearch(typed);
  const feed = useFeed(filter, search.isActive);
  const list = useList({ filter, search: search.shown });
  const older = useOlder(list, search.isActive || isFiltered ? null : feed.horizon);
  // While the bank looks for a new text there is no answer yet that could be old.
  const { failure, updatedAt, isAsking, again } = search.isActive && !search.isBusy ? search : feed;
  return {
    state: stateOf({ isFiltered, search, feed, list, older }),
    items: list.items ?? [],
    /** Where the rows come from: what went wrong there, how old they are, how to ask again. */
    source: { failure: failure ?? queryFailure(list.error), updatedAt, isAsking, again },
    pull: usePull(again),
    setTyped,
    filter,
    isFiltered,
    clearFilter: clear,
    search,
    feed,
    older,
  };
}

export type TransactionsViewModel = ReturnType<typeof useTransactionsViewModel>;
