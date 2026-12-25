/** The statements that take a page into the saved feed. Each runs inside one transaction. */
import type { Reader, Writer } from '@/database';

import { appending, type FeedWindow, refreshing, type TransactionPage } from '../domain/feed';
import type { SavedFeed } from '../service/transactions-repository';
import { places, saveRows } from './rows';

interface WindowRow {
  account_id: string;
  next_cursor: string | null;
  oldest_booked_at: number | null;
  has_skipped: number;
  refreshed_at: number;
}

const windowOf = (row: WindowRow): FeedWindow => ({
  accountId: row.account_id,
  nextCursor: row.next_cursor,
  oldestBookedAt: row.oldest_booked_at === null ? null : new Date(row.oldest_booked_at),
  hasSkipped: row.has_skipped === 1,
});

export async function readFeed(db: Reader): Promise<SavedFeed> {
  const rows = await db.all<WindowRow>('SELECT * FROM feed_windows ORDER BY account_id');
  const times = rows.map(({ refreshed_at }) => refreshed_at);
  return {
    windows: rows.map(windowOf),
    updatedAt: times.length === 0 ? null : new Date(Math.min(...times)),
  };
}

async function windowFor(db: Reader, accountId: string): Promise<FeedWindow | null> {
  const { windows } = await readFeed(db);
  return windows.find((window) => window.accountId === accountId) ?? null;
}

async function hasAnyOf(db: Reader, ids: readonly string[]): Promise<boolean> {
  const rows = await db.all(`SELECT 1 FROM transactions WHERE id IN (${places(ids)}) LIMIT 1`, ids);
  return rows.length > 0;
}

/** Accounts that are not in the list were closed. */
export async function keepOnly(db: Writer, accountIds: readonly string[]): Promise<void> {
  for (const table of ['transactions', 'found', 'feed_windows']) {
    await db.run(
      `DELETE FROM ${table} WHERE account_id NOT IN (${places(accountIds)})`,
      accountIds,
    );
  }
}

export async function takeNewest(
  db: Writer,
  accountId: string,
  page: TransactionPage,
  now: Date,
): Promise<void> {
  const ids = page.rows.map(({ id }) => id);
  const before = await windowFor(db, accountId);
  const change = refreshing(accountId, before, page, await hasAnyOf(db, ids));
  const { nextCursor, oldestBookedAt, hasSkipped } = change.window;
  await db.run(
    `DELETE FROM transactions
     WHERE account_id = ? AND booked_at > ? AND id NOT IN (${places(ids)})`,
    [accountId, change.deleteNewerThan?.getTime() ?? Number.MIN_SAFE_INTEGER, ...ids],
  );
  await saveRows(db, 'transactions', page.rows);
  await db.run('INSERT OR REPLACE INTO feed_windows VALUES (?, ?, ?, ?, ?)', [
    accountId,
    nextCursor,
    oldestBookedAt?.getTime() ?? null,
    hasSkipped ? 1 : 0,
    now.getTime(),
  ]);
}

/** `asked` is the window that the page was asked for. */
export async function takeOlder(
  db: Writer,
  asked: FeedWindow,
  page: TransactionPage,
): Promise<void> {
  const window = await windowFor(db, asked.accountId);
  // The feed was started again meanwhile. This page would leave a hole above it.
  if (window?.nextCursor !== asked.nextCursor) return;
  const { nextCursor, oldestBookedAt, hasSkipped } = appending(window, page);
  await saveRows(db, 'transactions', page.rows);
  await db.run(
    `UPDATE feed_windows SET next_cursor = ?, oldest_booked_at = ?, has_skipped = ?
     WHERE account_id = ?`,
    [nextCursor, oldestBookedAt?.getTime() ?? null, hasSkipped ? 1 : 0, asked.accountId],
  );
}
