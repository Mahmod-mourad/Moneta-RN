import type { SavedWindow } from '../domain/feed';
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

/** What to know about the rows that a bank found. */
export interface FoundRows {
  /** The bank has more matches than it sent. */
  readonly isCut: boolean;
  /** Some matches cannot be shown exactly, so they are left out. */
  readonly hasSkipped: boolean;
}

/**
 * Every method rejects with an `AppError` when the bank is the problem, with an `AbortError` when
 * the work was given up, and with the error of the database when the phone is.
 */
export interface TransactionsRepository {
  list: (request: ListRequest) => Promise<SavedList>;
  /** How far back the saved rows of each account reach. */
  windows: () => Promise<readonly SavedWindow[]>;
  find: (id: string) => Promise<Transaction | null>;
  /** Asks for the newest page of each account, and forgets every other account. */
  refresh: (accountIds: readonly string[], signal?: AbortSignal) => Promise<void>;
  /** Asks for the next page of the accounts that hold the feed back. */
  loadOlder: (signal?: AbortSignal) => Promise<void>;
  /** Asks for a large page of the account, or of each one, that has more. */
  backfill: (accountId: string | null, signal?: AbortSignal) => Promise<void>;
  /** Saves what the bank finds, for `list`. */
  search: (text: string, accountIds: readonly string[], signal?: AbortSignal) => Promise<FoundRows>;
}
