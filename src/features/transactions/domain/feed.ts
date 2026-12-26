/** The rules that keep saved pages and new ones in one list without holes. See ADR 011. */
import type { Transaction } from './transaction';

/** How far back the saved rows of one account reach. */
export interface FeedWindow {
  readonly accountId: string;
  /** The bank's mark for the next older page. `null` when there is none. */
  readonly nextCursor: string | null;
  /** When the oldest row was booked that the bank sent so far. */
  readonly oldestBookedAt: Date | null;
  /** When the oldest row was booked that this app cannot show exactly. `null` without such a row. */
  readonly oldestSkippedAt: Date | null;
}

/** A window as it is on the phone. */
export interface SavedWindow extends FeedWindow {
  /** When the bank last sent the newest page. */
  readonly refreshedAt: Date;
}

/** One page as the bank sent it, newest first. */
export interface TransactionPage extends Omit<FeedWindow, 'accountId'> {
  readonly rows: readonly Transaction[];
}

export interface FeedChange {
  readonly window: FeedWindow;
  /**
   * Saved rows of the account that are newer than this, and not in the page, are gone. `null`
   * means every row that is not in the page.
   */
  readonly deleteNewerThan: Date | null;
}

/** The newest page again. `isTouching` is true when a row of it was saved before. */
export function refreshing(
  accountId: string,
  window: FeedWindow | null,
  page: TransactionPage,
  isTouching: boolean,
): FeedChange {
  const { nextCursor, oldestBookedAt, oldestSkippedAt } = page;
  // The page is the whole history. Or more rows than one page came since the last time, and then
  // the old ones would hide a hole.
  if (window === null || nextCursor === null || oldestBookedAt === null || !isTouching) {
    const restarted = { accountId, nextCursor, oldestBookedAt, oldestSkippedAt };
    return { window: restarted, deleteNewerThan: null };
  }
  // Down to its end the page says again what cannot be read. The bank may have corrected it.
  const before = window.oldestSkippedAt;
  const isBelowPage = before !== null && before <= oldestBookedAt;
  return {
    window: { ...window, oldestSkippedAt: isBelowPage ? before : oldestSkippedAt },
    deleteNewerThan: oldestBookedAt,
  };
}

/** The next older page. Throws when it is not older: from a bank that goes in a circle, for ever. */
export function appending(window: FeedWindow, page: TransactionPage): FeedWindow {
  const { accountId, oldestBookedAt: before } = window;
  const oldestBookedAt = page.oldestBookedAt ?? before;
  if (before !== null && oldestBookedAt !== null && oldestBookedAt > before) {
    throw new Error('The page is not older.');
  }
  const oldestSkippedAt = page.oldestSkippedAt ?? window.oldestSkippedAt;
  return { accountId, nextCursor: page.nextCursor, oldestBookedAt, oldestSkippedAt };
}

/** One account can be complete further back than the feed of all of them. */
export const windowsOf = <Window extends FeedWindow>(
  windows: readonly Window[],
  accountId: string | null,
): readonly Window[] =>
  accountId === null ? windows : windows.filter((window) => window.accountId === accountId);

/**
 * At this moment and before it some account may have rows that are not here yet, so only newer ones
 * are shown. What is on screen is then final: older pages add rows below it, and never between.
 * `null` when every account is complete.
 */
export function horizonOf(windows: readonly FeedWindow[]): Date | null {
  const limits = windows
    .filter(({ nextCursor }) => nextCursor !== null)
    .map(({ oldestBookedAt }) => oldestBookedAt?.getTime() ?? Infinity);
  if (limits.length === 0) return null;
  // An account that said nothing but "there is more" holds everything back.
  return new Date(Math.min(Math.max(...limits), LAST_MOMENT));
}

/** Whether the bank sent at least the newest page of each of these accounts. */
export const areLoaded = (windows: readonly FeedWindow[], accountIds: readonly string[]): boolean =>
  accountIds.every((id) => windows.some(({ accountId }) => accountId === id));

/** What is known about the list of one account, or of all of them. */
export interface FeedStatus {
  /** When the bank last answered. `null` when nothing of the list was ever loaded. */
  readonly updatedAt: Date | null;
  /** The bank sent rows that this app cannot show exactly. */
  readonly hasSkipped: boolean;
  readonly horizon: Date | null;
}

export function statusOf(windows: readonly SavedWindow[], accountId: string | null): FeedStatus {
  const own = windowsOf(windows, accountId);
  const times = own.map(({ refreshedAt }) => refreshedAt.getTime());
  return {
    // Of several accounts the one that was asked longest ago.
    updatedAt: times.length === 0 ? null : new Date(Math.min(...times)),
    hasSkipped: own.some(({ oldestSkippedAt }) => oldestSkippedAt !== null),
    horizon: horizonOf(own),
  };
}

/** The last one that a `Date` can hold. */
const LAST_MOMENT = 8_640_000_000_000_000;

/** The accounts that hold the list back. Their next pages show older rows. */
export function windowsToPage(windows: readonly FeedWindow[]): readonly FeedWindow[] {
  const horizon = horizonOf(windows)?.getTime();
  return windows.filter(
    ({ nextCursor, oldestBookedAt }) =>
      nextCursor !== null && (oldestBookedAt?.getTime() ?? LAST_MOMENT) === horizon,
  );
}
