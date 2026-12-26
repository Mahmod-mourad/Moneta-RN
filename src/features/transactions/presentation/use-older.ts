import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';
import type { useList } from './use-list';

/** Asks the bank for its next older rows, one page at a time. */
function useOlderPage(showMore: () => Promise<unknown>) {
  const service = useTransactions();
  const queries = useQueryClient();
  const { mutate, isPending, isError } = useMutation({
    mutationKey: transactionsKeys.older,
    mutationFn: () => service.loadOlder(),
    onSuccess: async () => {
      // They stand below all others, so only they are read. Unless the list is being read right
      // now: that began before they were saved, and could end without them.
      if (queries.isFetching({ queryKey: transactionsKeys.lists }) > 0) {
        await queries.invalidateQueries({ queryKey: transactionsKeys.saved });
        return;
      }
      await showMore();
      await queries.invalidateQueries({ queryKey: transactionsKeys.windows });
    },
  });
  const load = () => {
    // Not `isPending`: the screen hears of it a moment later, and may ask twice until then.
    if (queries.isMutating({ mutationKey: transactionsKeys.older }) === 0) mutate();
  };
  return { load, isLoading: isPending, hasFailed: isError };
}

/**
 * What is behind the last row: first more rows on this phone, then older ones at the bank.
 * `horizon` is `null` when the bank has none for this list.
 */
export function useOlder(list: ReturnType<typeof useList>, horizon: Date | null) {
  const { load, isLoading, hasFailed } = useOlderPage(list.showMore);
  const canLoad = list.hasAllSaved && horizon !== null;
  // After a failure only the button asks again, not every row that comes into view.
  const isWanted = canLoad && !hasFailed;
  // All rows so far can be of one moment, and then none is shown yet. The end of an empty list
  // never comes near, so nothing else would ask.
  const isStuck = isWanted && !isLoading && list.items?.length === 0;
  useEffect(() => {
    if (isStuck) load();
  });
  return {
    canLoad,
    isLoading,
    hasFailed,
    load,
    /** The end of the list comes near. Called many times. */
    nearEnd: () => {
      if (!list.hasAllSaved) void list.showMore();
      else if (isWanted) load();
    },
  };
}
