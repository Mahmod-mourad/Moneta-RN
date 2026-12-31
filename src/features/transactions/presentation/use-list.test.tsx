/** The list grows while somebody scrolls, and changes under them. On real SQLite. */
import { ApiError } from '@moneta/networking';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createTestQueryClient } from '@/api/test-query-client';

import { createTestFeed, type TestRow } from '../data/test-bank';
import { NO_FILTER } from '../domain/transaction-filter';
import type { Notes } from '../service/notes';
import { createTransactionsService } from '../service/transactions-service';
import { TransactionsProvider } from './transactions-context';
import { transactionsKeys } from './transactions-keys';
import { type ListSource, useList } from './use-list';
import { useOlder } from './use-older';

const FEED: ListSource = { filter: NO_FILTER, search: null };

const newestFirst = (newest: number): TestRow[] =>
  Array.from({ length: newest }, (_, index) => ({ at: newest - index }));
const idOf = ({ at, id }: TestRow) => id ?? `a-${String(at).padStart(3, '0')}`;

/** Lets everything end that needs no more than this phone and an answer of the bank. */
const moment = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

<<<<<<< HEAD
/** The list itself does not ask for them. */
const NO_NOTES = {} as Notes;

/** The rows of the bank, `pageSize` of them on this phone. */
async function start(rows: readonly TestRow[], pageSize = 1000) {
=======
/**
 * The rows of the bank, `pageSize` of them on this phone. A test that ends with an empty list says
 * that the bank has no older ones (`null`), as the app would. Otherwise it is asked without end.
 */
async function start(
  rows: readonly TestRow[],
  pageSize = 1000,
  horizon: Date | null = new Date(0),
) {
>>>>>>> module/05-release
  const feed = createTestFeed({ pageSize });
  feed.bank.rows = { a: rows };
  await feed.repository.refresh(['a']);
  const accounts = { accounts: [], isComplete: true };
  const known = () => Promise.resolve(accounts);
  const service = createTransactionsService(feed.repository, { saved: known, refresh: known });
  /** What was read from this phone arrives when this is over. */
  const reading = { hold: null as Promise<void> | null };
  const list: typeof service.list = async (request) => {
    const answer = await service.list(request);
    await reading.hold;
    return answer;
  };
  const queries = createTestQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queries}>
      <TransactionsProvider transactions={{ ...service, list, notes: NO_NOTES }}>
        {children}
      </TransactionsProvider>
    </QueryClientProvider>
  );
  const { result, rerender } = await renderHook(
    (source: ListSource) => {
      const shown = useList(source);
      return { list: shown, older: useOlder(shown, horizon) };
    },
    { wrapper, initialProps: FEED },
  );
  const ids = () =>
    result.current.list.items?.flatMap((item) =>
      item.type === 'transaction' ? [item.transaction.id] : [],
    );
  const has = (length: number) =>
    waitFor(() => {
      expect(ids()).toHaveLength(length);
    });
  /** How often a part of the list was read. */
  const reads = () => feed.file.log.filter((sql) => sql.includes('LIMIT')).length;
  /** How often the bank was asked for an older page. */
  const asked = () => feed.bank.requests.filter(({ cursor }) => cursor !== undefined).length;
  return { ...feed, queries, reading, result, rerender, ids, has, reads, asked };
}

it('reads the next rows when it is asked for more, until there are none', async () => {
  const { result, ids, has, asked } = await start(newestFirst(450));
  await has(200);
  for (const length of [400, 450]) {
    expect(result.current.list.hasAllSaved).toBe(false);
    // The bank is not needed for what this phone has.
    expect(result.current.older.canLoad).toBe(false);
    await act(() => {
      result.current.older.nearEnd();
    });
    await has(length);
  }
  expect(result.current.list.hasAllSaved).toBe(true);
  expect(result.current.older.canLoad).toBe(true);
  expect(asked()).toBe(0);
  expect(ids()).toEqual(newestFirst(450).map(idOf));
});

it('is whole again after something changed, although the end came near meanwhile', async () => {
  const { bank, repository, queries, result, ids, has } = await start(newestFirst(450));
  await has(200);
  bank.rows = { a: newestFirst(451) };
  await repository.refresh(['a']);
  await act(async () => {
    const isReadAgain = queries.invalidateQueries();
    void result.current.list.showMore();
    await isReadAgain;
  });
  await waitFor(() => {
    expect(ids()?.[0]).toBe('a-451');
  });
  expect(ids()).toEqual(newestFirst(451).map(idOf).slice(0, ids()?.length));
});

it('never has the rows of one filter under another', async () => {
  const { reading, rerender, ids, has } = await start(newestFirst(3), 1000, null);
  await has(3);
  let read = () => {};
  reading.hold = new Promise((resolve) => (read = resolve));
  await rerender({ ...FEED, filter: { ...NO_FILTER, categories: ['Rent'] } });
  await moment();
  expect(ids()).toBeUndefined();
  await act(() => {
    read();
  });
  await has(0);
});

it('keeps the rows until those of the next answer are read, and needs nothing meanwhile', async () => {
  const { reading, result, rerender, ids, has, asked } = await start(newestFirst(3), 1000, null);
  await has(3);
  let read = () => {};
  reading.hold = new Promise((resolve) => (read = resolve));
  await rerender({ ...FEED, search: { in: 'saved', text: 'a-', answeredAt: 1 } });
  await moment();
  expect(ids()).toHaveLength(3);
  // So the end of the old rows does not lead to the bank.
  expect(result.current.list.hasAllSaved).toBe(false);
  await act(() => {
    result.current.older.nearEnd();
  });
  expect(asked()).toBe(0);
  await act(() => {
    read();
  });
  await has(0);
});

describe('an older page of the bank', () => {
  it('is added at the end, and only the new rows are read', async () => {
    const { result, reads, ids, has } = await start(newestFirst(300), 100);
    // The last row of a page waits for the next one, which may have rows of the same moment.
    await has(99);
    const before = reads();
    await act(() => {
      result.current.older.load();
    });
    await has(199);
    expect(reads() - before).toBe(1);
    expect(ids()).toEqual(newestFirst(300).map(idOf).slice(0, 199));
  });

  it('can have nothing to show yet, and no row comes twice after it', async () => {
    const sameMoment = ['s', 'r', 'q', 'p'].map((id) => ({ at: 5, id }));
    const rows = [{ at: 9 }, { at: 8 }, ...sameMoment, ...newestFirst(4)];
    const { result, ids, has } = await start(rows, 3);
    await has(2);
    for (const length of [2, 8]) {
      await act(() => {
        result.current.older.load();
      });
      await moment();
      await has(length);
    }
    expect(ids()).toEqual(rows.map(idOf).slice(0, 8));
  });

  it('is asked for once, and after a failure only when somebody asks', async () => {
    const { bank, result, has, asked } = await start(newestFirst(300), 100);
    await has(99);
    bank.error = new ApiError({ kind: 'offline' });
    await act(() => {
      result.current.older.nearEnd();
      result.current.older.nearEnd();
    });
    await waitFor(() => {
      expect(result.current.older.hasFailed).toBe(true);
    });
    await act(() => {
      result.current.older.nearEnd();
    });
    expect(asked()).toBe(1);
    bank.error = null;
    await act(() => {
      result.current.older.load();
    });
    await has(199);
    expect(asked()).toBe(2);
  });

  it('is not lost when it comes while the whole list is being read again', async () => {
    const { queries, reading, result, has } = await start(newestFirst(300), 100);
    await has(99);
    let read = () => {};
    reading.hold = new Promise((resolve) => (read = resolve));
    await act(() => {
      void queries.invalidateQueries({ queryKey: transactionsKeys.lists });
    });
    await moment();
    // The list was read before this page is saved, and arrives after it.
    await act(() => {
      result.current.older.load();
    });
    await moment();
    await act(() => {
      read();
    });
    await has(199);
  });
});
