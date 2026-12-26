import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { queryFailure } from '@/api/query-failure';

import { searchText } from '../domain/search-text';
import type { SearchOutcome } from '../service/transactions-service';
import { useTransactions } from './transactions-context';
import { transactionsKeys } from './transactions-keys';

/** How long nobody types before the bank is asked. */
export const PAUSE = 300;

/** The text, once nobody has typed for a moment. Clearing the field ends the search at once. */
function useSettled(text: string): string {
  const [settled, setSettled] = useState(text);
  // Not only for what is returned: after a quick new letter the old text would be asked for again.
  if (text === '' && settled !== '') setSettled('');
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(text);
    }, PAUSE);
    return () => {
      clearTimeout(timer);
    };
  }, [text]);
  return text === '' ? '' : settled;
}

export type ShownSearch = SearchOutcome & {
  readonly text: string;
  /** The same text asked again is another answer, with rows of its own. */
  readonly answeredAt: number;
};

/** The last answer stays on screen until the next one, so that the list does not blink. */
function useLastAnswer() {
  const [last, setLast] = useState<ShownSearch | null>(null);
  const keep = (isActive: boolean, answer: ShownSearch | null) => {
    const next = isActive ? (answer ?? last) : null;
    if (next !== last) setLast(next);
    return next;
  };
  return { last, keep };
}

/**
 * Asks the bank once the person stops typing. Each text is a query of its own, so a newer one
 * aborts the request of the one before, and a late answer has nowhere to go.
 */
export function useSearch(typed: string) {
  const service = useTransactions();
  const text = searchText(typed);
  const settled = useSettled(text);
  const { last, keep } = useLastAnswer();
  const query = useQuery({
    queryKey: transactionsKeys.search(settled),
    queryFn: async ({ signal }): Promise<ShownSearch> => {
      // What the bank found stays on screen when it cannot be asked again.
      const hasAnswer = last?.in === 'found' && last.text === settled;
      const outcome = await service.search(settled, signal, hasAnswer);
      return { ...outcome, text: settled, answeredAt: Date.now() };
    },
    enabled: settled !== '',
    // What was found is saved for the last text only, so an older answer is never used again.
    gcTime: 0,
    // Without the bank it is only a stopgap: it is asked as soon as the phone is online again.
    staleTime: ({ state }) => (state.data?.in === 'saved' ? 0 : Infinity),
  });
  const failure = queryFailure(query.error);
  const shown = keep(text !== '', query.data ?? null);
  // The query is thrown away with a hidden tab, the answer on screen is not.
  const hasFailed = failure !== null && query.data === undefined && shown?.text !== settled;
  return {
    isActive: text !== '',
    /** Still typing, or the bank has not answered. */
    isBusy: text !== '' && !hasFailed && shown?.text !== text,
    /** The answer on screen. While the next one is on its way it belongs to an older text. */
    shown,
    /** Why the last request for this text did not work. */
    failure,
    /** There is no answer to this text at all. Otherwise `shown` is only old. */
    hasFailed,
    updatedAt: shown && new Date(shown.answeredAt),
    isAsking: query.isFetching,
    again: query.refetch,
  };
}
