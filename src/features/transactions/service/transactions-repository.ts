import type { FeedWindow } from '../domain/feed';
import type { Transaction } from '../domain/transaction';
import type { TransactionFilter } from '../domain/transaction-filter';

export interface ListRequest {
  readonly filter: TransactionFilter;
  /** `null` for the feed. */
  readonly search: { readonly text: string; readonly in: 'found' | 'saved' } | null;
  /** The id of the last row of the part before this one. `null` for the first part. */
  readonly after: string | null;
  readonly limit: number;
}

export interface SavedList {
  readonly rows: readonly Transaction[];
  /** More rows on this phone behind these. */
  readonly hasMoreSaved: boolean;
}

export interface SavedFeed {
  readonly windows: readonly FeedWindow[];
  /** When the bank last answered. `null` when it was never asked. */
  readonly updatedAt: Date | null;
}

/** Every method rejects with an `AppError`, or with an `AbortError` when it is cancelled. */
export interface TransactionsRepository {
  list: (request: ListRequest) => Promise<SavedList>;
  feed: () => Promise<SavedFeed>;
  find: (id: string) => Promise<Transaction | null>;
  /** Asks for the newest page of each account, and forgets every other account. */
  refresh: (accountIds: readonly string[], signal?: AbortSignal) => Promise<void>;
  /** Asks for the next page of the accounts that hold the feed back. */
  loadOlder: (signal?: AbortSignal) => Promise<void>;
  /** Asks for a large page of the account, or of each one, that has more. */
  backfill: (accountId: string | null, signal?: AbortSignal) => Promise<void>;
  /** Saves what the bank finds, for `list`. True when it has more than it sent. */
  search: (text: string, accountIds: readonly string[], signal?: AbortSignal) => Promise<boolean>;
}
