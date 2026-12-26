import { type QueryKey, useQuery } from '@tanstack/react-query';

import { queryFailure } from './query-failure';

/** The bank is not asked again sooner than this, unless the person asks for it. */
const FRESH_FOR = 30_000;

/**
 * Asks the bank when the screen appears, when the app comes back to the front and when the phone
 * is online again. `ask` saves the answer on the phone, and the screen reads it from there.
 */
export function useRefresh(queryKey: QueryKey, ask: (signal: AbortSignal) => Promise<unknown>) {
  const { error, isFetching, refetch } = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      await ask(signal);
      return true;
    },
    staleTime: FRESH_FOR,
    // With a value from the start, what went wrong is still known while it is tried again.
    initialData: false,
    initialDataUpdatedAt: 0,
  });
  return { failure: queryFailure(error), isRefreshing: isFetching, refresh: refetch };
}
