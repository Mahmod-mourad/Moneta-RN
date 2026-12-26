/** The statements that take a page into the saved feed. Each runs inside one transaction. */
import { places, type Reader, type Writer } from '@/database';

import {
  appending,
  type FeedWindow,
  refreshing,
  type SavedWindow,
  type TransactionPage,
} from '../domain/feed';
import { saveRows } from './rows';

interface WindowRow {
  account_id: string;
  next_cursor: string | null;
  oldest_booked_at: number | null;
  oldest_skipped_at: number | null;
  refreshed_at: number;
}

const dateOf = (time: number | null): Date | null => (time === null ? null : new Date(time));
const timeOf = (date: Date | null): number | null => date?.getTime() ?? null;

const windowOf = (row: WindowRow): SavedWindow => ({
  accountId: row.account_id,
  nextCursor: row.next_cursor,
  oldestBookedAt: dateOf(row.oldest_booked_at),
  oldestSkippedAt: dateOf(row.oldest_skipped_at),
  refreshedAt: new Date(row.refreshed_at),
});

export async function readWindows(db: Reader): Promise<SavedWindow[]> {
  const rows = await db.all<WindowRow>('SELECT * FROM feed_windows ORDER BY account_id');
  return rows.map(windowOf);
}

async function windowFor(db: Reader, accountId: string): Promise<FeedWindow | null> {
  return (await readWindows(db)).find((window) => window.accountId === accountId) ?? null;
}

async function hasAnyOf(db: Reader, ids: readonly string[]): Promise<boolean> {
  const rows = await db.all(`SELECT 1 FROM transactions WHERE id IN (${places(ids)}) LIMIT 1`, ids);
  return rows.length > 0;
}

/**
 * Every other account was closed, or cannot be read any more. The screen says that the
 * transactions of such an account are not listed, so none of them may be left over.
 */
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
  const { nextCursor, oldestBookedAt, oldestSkippedAt } = change.window;
  await db.run(
    `DELETE FROM transactions
     WHERE account_id = ? AND booked_at > ? AND id NOT IN (${places(ids)})`,
    [accountId, change.deleteNewerThan?.getTime() ?? Number.MIN_SAFE_INTEGER, ...ids],
  );
  await saveRows(db, 'transactions', page.rows);
  await db.run('INSERT OR REPLACE INTO feed_windows VALUES (?, ?, ?, ?, ?)', [
    accountId,
    nextCursor,
    timeOf(oldestBookedAt),
    timeOf(oldestSkippedAt),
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
  const { nextCursor, oldestBookedAt, oldestSkippedAt } = appending(window, page);
  await saveRows(db, 'transactions', page.rows);
  await db.run(
    `UPDATE feed_windows SET next_cursor = ?, oldest_booked_at = ?, oldest_skipped_at = ?
     WHERE account_id = ?`,
    [nextCursor, timeOf(oldestBookedAt), timeOf(oldestSkippedAt), asked.accountId],
  );
}
