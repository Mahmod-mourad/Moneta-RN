import { CancelledError, type Send } from '@moneta/networking';

import { translated } from '@/api/to-app-error';
import type { Database, Reader } from '@/database';

import {
  type FeedWindow,
  horizonOf,
  type TransactionPage,
  windowsOf,
  windowsToPage,
} from '../domain/feed';
import type { Transaction } from '../domain/transaction';
import type { ListRequest, TransactionsRepository } from '../service/transactions-repository';
import { isAnswerTo, takeFound } from './found-rows';
import { type RowTable, selectRows } from './rows';
import { keepOnly, readFeed, takeNewest, takeOlder } from './saved-feed';
import { selectionOf } from './selection';
import { LARGEST_PAGE, PAGE_SIZE, pageRequest } from './transactions-api';

export interface TransactionsSources {
  send: Send;
  /** The saved data of whoever is signed in. */
  database: () => Database;
  now: () => Date;
}

/** One more than asked for, which says whether there are more. */
async function list(db: Reader, { filter, search, after, limit }: ListRequest) {
  const isFound = search?.in === 'found';
  if (isFound && !(await isAnswerTo(db, search.text))) return { rows: [], hasMoreSaved: false };
  const selection = isFound
    ? selectionOf(filter)
    : selectionOf(filter, {
        text: search?.text,
        since: horizonOf(windowsOf((await readFeed(db)).windows, filter.accountId)),
      });
  const table = isFound ? 'found' : 'transactions';
  const rows = await selectRows(db, table, selection, { after, limit: limit + 1 });
  return { rows: rows.slice(0, limit), hasMoreSaved: rows.length > limit };
}

async function find(db: Reader, id: string): Promise<Transaction | null> {
  const byId = { where: 'id = ?', values: [id], order: ['id'], direction: 'ASC' } as const;
  const tables: RowTable[] = ['transactions', 'found'];
  for (const table of tables) {
    const [row] = await selectRows(db, table, byId, { after: null, limit: 1 });
    if (row) return row;
  }
  return null;
}

/** Gets a page for each window, and saves all of them or none. */
async function takeOlderPages(
  sources: TransactionsSources,
  choose: (windows: readonly FeedWindow[]) => readonly FeedWindow[],
  limit: number,
  signal?: AbortSignal,
): Promise<void> {
  const saved = sources.database();
  const windows = choose((await saved.read(readFeed)).windows);
  const pages = await Promise.all(
    windows.map(async (window) => {
      const cursor = window.nextCursor ?? undefined;
      const options = { limit, ...(cursor !== undefined && { cursor }) };
      return [window, await sources.send(pageRequest(window.accountId, options), signal)] as const;
    }),
  );
  await saved.write(async (db) => {
    for (const [window, page] of pages) await takeOlder(db, window, page);
  });
}

function firstPages(
  send: Send,
  accountIds: readonly string[],
  options: { search?: string },
  signal?: AbortSignal,
) {
  const page = async (id: string): Promise<[string, TransactionPage]> => [
    id,
    await send(pageRequest(id, options), signal),
  ];
  return Promise.all(accountIds.map(page));
}

export function createTransactionsRepository(sources: TransactionsSources): TransactionsRepository {
  const { send, database, now } = sources;
  return {
    list: (request) => translated(() => database().read((db) => list(db, request))),
    feed: () => translated(() => database().read(readFeed)),
    find: (id) => translated(() => database().read((db) => find(db, id))),
    refresh: (accountIds, signal) =>
      translated(async () => {
        const saved = database();
        const pages = await firstPages(send, accountIds, {}, signal);
        await saved.write(async (db) => {
          await keepOnly(db, accountIds);
          for (const [id, page] of pages) await takeNewest(db, id, page, now());
        });
      }),
    loadOlder: (signal) =>
      translated(() => takeOlderPages(sources, windowsToPage, PAGE_SIZE, signal)),
    backfill: (accountId, signal) => {
      const choose = (windows: readonly FeedWindow[]) =>
        windowsOf(windows, accountId).filter(({ nextCursor }) => nextCursor !== null);
      return translated(() => takeOlderPages(sources, choose, LARGEST_PAGE, signal));
    },
    search: (text, accountIds, signal) =>
      translated(async () => {
        const saved = database();
        const pages = (await firstPages(send, accountIds, { search: text }, signal)).map(
          ([, page]) => page,
        );
        return saved.write((db) => {
          // A newer search took over while this one waited for its turn.
          if (signal?.aborted) throw new CancelledError();
          return takeFound(db, text, pages);
        });
      }),
  };
}
