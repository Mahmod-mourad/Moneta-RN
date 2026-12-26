/** The list grows while somebody scrolls, and changes under them. On real SQLite. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createTestFeed } from '../data/test-bank';
import { NO_FILTER } from '../domain/transaction-filter';
import { createTransactionsService } from '../service/transactions-service';
import { TransactionsProvider } from './transactions-context';
import { useList } from './use-list';

const newestFirst = (newest: number) =>
  Array.from({ length: newest }, (_, index) => newest - index);
const idOf = (at: number) => `a-${String(at).padStart(3, '0')}`;

async function start(count: number) {
  const feed = createTestFeed({ pageSize: 1000 });
  feed.bank.set('a', newestFirst(count));
  await feed.repository.refresh(['a']);
  const none = () => Promise.resolve([]);
  const service = createTransactionsService(feed.repository, { list: none, refresh: none });
  const queries = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queries}>
      <TransactionsProvider transactions={service}>{children}</TransactionsProvider>
    </QueryClientProvider>
  );
  const { result } = await renderHook(() => useList({ filter: NO_FILTER, search: null }), {
    wrapper,
  });
  const ids = () =>
    result.current.items?.flatMap((item) =>
      item.type === 'transaction' ? [item.transaction.id] : [],
    );
  const has = (length: number) =>
    waitFor(() => {
      expect(ids()).toHaveLength(length);
    });
  return { ...feed, queries, result, ids, has };
}

it('reads the next rows when it is asked for more, until there are none', async () => {
  const { result, ids, has } = await start(450);
  await has(200);
  for (const length of [400, 450]) {
    expect(result.current.hasMoreSaved).toBe(true);
    await act(() => {
      result.current.showMore();
    });
    await has(length);
  }
  expect(result.current.hasMoreSaved).toBe(false);
  expect(ids()).toEqual(newestFirst(450).map(idOf));
});

it('is whole again after something changed, although the end came near meanwhile', async () => {
  const { bank, repository, queries, result, ids, has } = await start(450);
  await has(200);
  bank.set('a', newestFirst(451));
  await repository.refresh(['a']);
  await act(async () => {
    const isReadAgain = queries.invalidateQueries();
    result.current.showMore();
    await isReadAgain;
  });
  await waitFor(() => {
    expect(ids()?.[0]).toBe(idOf(451));
  });
  expect(ids()).toEqual(newestFirst(451).map(idOf).slice(0, ids()?.length));
});
