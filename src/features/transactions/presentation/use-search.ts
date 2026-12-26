import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { queryFailure } from '@/api/query-failure';

import type { SearchOutcome } from '../service/transactions-service';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';

/** How long nobody types before the bank is asked. */
export const PAUSE = 300;

/** The text, once nobody has typed for a moment. */
function useSettled(text: string): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(text);
    }, PAUSE);
    return () => {
      clearTimeout(timer);
    };
  }, [text]);
  // Clearing the field ends the search at once.
  return text === '' ? '' : settled;
}

export interface ShownSearch extends SearchOutcome {
  readonly text: string;
}

/** The last answer stays on screen until the next one, so that the list does not blink. */
function useLastAnswer(isActive: boolean, answer: ShownSearch | null): ShownSearch | null {
  const [last, setLast] = useState<ShownSearch | null>(null);
  const next = isActive ? (answer ?? last) : null;
  if (next !== last) setLast(next);
  return next;
}

/**
 * Asks the bank once the person stops typing. Each text is a query of its own, so a newer one
 * aborts the request of the one before, and a late answer has nowhere to go.
 */
export function useSearch(typed: string) {
  const service = useTransactions();
  const text = typed.trim();
  const settled = useSettled(text);
  const query = useQuery({
    queryKey: transactionsKeys.search(settled),
    queryFn: async ({ signal }) => ({ text: settled, ...(await service.search(settled, signal)) }),
    enabled: settled !== '',
    // What was found is saved for the last text only, so an older answer is never used again.
    gcTime: 0,
    staleTime: Infinity,
  });
  const isSettled = settled === text;
  const answer = isSettled ? (query.data ?? null) : null;
  const failure = isSettled ? queryFailure(query.error) : null;
  return {
    text,
    isActive: text !== '',
    /** Still typing, or the bank has not answered. */
    isBusy: text !== '' && answer === null && failure === null,
    /** The answer on screen. While the next one is on its way it belongs to an older text. */
    shown: useLastAnswer(text !== '', answer),
    failure,
    retry: () => void query.refetch(),
  };
}
