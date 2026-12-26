/** The rules that keep saved pages and new ones in one list without holes. See ADR 011. */
import type { Transaction } from './transaction';

/** How far back the saved rows of one account reach. */
export interface FeedWindow {
  readonly accountId: string;
  /** The bank's mark for the next older page. `null` when there is none. */
  readonly nextCursor: string | null;
  /** When the oldest row was booked that the bank sent so far. */
  readonly oldestBookedAt: Date | null;
  /** The bank sent a row that this app cannot show exactly. */
  readonly hasSkipped: boolean;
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
  const { nextCursor, oldestBookedAt, hasSkipped } = page;
  // The page is the whole history. Or more rows than one page came since the last time, and then
  // the old ones would hide a hole.
  if (window === null || nextCursor === null || oldestBookedAt === null || !isTouching) {
    const restarted = { accountId, nextCursor, oldestBookedAt, hasSkipped };
    return { window: restarted, deleteNewerThan: null };
  }
  return {
    window: { ...window, hasSkipped: window.hasSkipped || hasSkipped },
    deleteNewerThan: oldestBookedAt,
  };
}

/** The next older page. */
export const appending = (window: FeedWindow, page: TransactionPage): FeedWindow => ({
  accountId: window.accountId,
  nextCursor: page.nextCursor,
  oldestBookedAt: page.oldestBookedAt ?? window.oldestBookedAt,
  hasSkipped: window.hasSkipped || page.hasSkipped,
});

/** One account can be complete further back than the feed of all of them. */
export const windowsOf = (
  windows: readonly FeedWindow[],
  accountId: string | null,
): readonly FeedWindow[] =>
  accountId === null ? windows : windows.filter((window) => window.accountId === accountId);

export const hasMore = (windows: readonly FeedWindow[]): boolean =>
  windows.some(({ nextCursor }) => nextCursor !== null);

/**
 * Before this moment some account may have rows that are not here yet, so nothing older is shown.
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
