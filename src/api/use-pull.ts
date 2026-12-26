import { useState } from 'react';

/**
 * Pulling down to refresh. The spinner belongs to the pull: a refresh that starts by itself must
 * not move the content.
 */
export function usePull(refresh: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => {
    setRefreshing(true);
    void refresh().finally(() => {
      setRefreshing(false);
    });
  };
  return { refreshing, onRefresh };
}
