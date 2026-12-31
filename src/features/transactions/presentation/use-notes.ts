import { useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import { queryFailure } from '@/api/query-failure';

import { useNotes } from './transactions-context';
import { transactionsKeys } from './transactions-keys';

/** What the person wrote on one transaction, read from this phone. */
export function useTransactionNotes(id: string) {
  const notes = useNotes();
  const { data, error, refetch } = useQuery({
    queryKey: transactionsKeys.notes(id),
    queryFn: () => notes.find(id),
    staleTime: Infinity,
  });
  return { found: data, failure: queryFailure(error), retry: () => void refetch() };
}

/** What did not reach the bank yet, and whether the app is waiting to try again. */
export function useWaitingNotes() {
  const { sync, waiting } = useNotes();
  const { data } = useQuery({
    queryKey: transactionsKeys.waitingNotes,
    queryFn: waiting,
    staleTime: Infinity,
  });
  const state = useSyncExternalStore(sync.subscribe, sync.getState);
  return {
    /** Nothing to say while they are being sent, which is over in a moment. */
    pending: state === 'waiting' ? (data?.pending ?? 0) : 0,
    undecided: data?.undecided ?? [],
  };
}
