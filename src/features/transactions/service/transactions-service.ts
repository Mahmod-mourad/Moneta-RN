import { type AppFailure, failureIn } from '@/core/app-error';
import type { Currency } from '@/core/money';

import { horizonOf, type SavedWindow, windowsOf } from '../domain/feed';
import type { Transaction } from '../domain/transaction';
import { needsHistory, type TransactionFilter } from '../domain/transaction-filter';
import type {
  FoundRows,
  ListRequest,
  SavedList,
  TransactionsRepository,
} from './transactions-repository';

/** What this feature needs to know about an account. */
export interface FeedAccount {
  readonly id: string;
  readonly name: string;
  readonly currency: Currency;
}

export interface KnownAccounts {
  readonly accounts: readonly FeedAccount[];
  /** False when the person has an account that this app cannot read. */
  readonly isComplete: boolean;
}

/** The accounts of the person. Another feature owns them. */
export interface AccountSource {
  /** From this phone. `null` when the bank was never asked. */
  saved: () => Promise<KnownAccounts | null>;
  /** From the bank. */
  refresh: (signal?: AbortSignal) => Promise<KnownAccounts>;
}

/** `saved` when the bank could not be asked, and only the rows on this phone were searched. */
export type SearchOutcome = ({ readonly in: 'found' } & FoundRows) | { readonly in: 'saved' };

export interface TransactionsService {
  list: (request: ListRequest) => Promise<SavedList>;
  windows: () => Promise<readonly SavedWindow[]>;
  find: (id: string) => Promise<Transaction | null>;
  /** From this phone. `null` when the bank was never asked. */
  accounts: () => Promise<KnownAccounts | null>;
  refresh: (signal?: AbortSignal) => Promise<void>;
  loadOlder: (signal?: AbortSignal) => Promise<void>;
  /**
   * Loads older pages until the answer to the filter is right. `onProgress` is called now and
   * then, and at the end.
   */
  completeHistory: (
    filter: TransactionFilter,
    onProgress: () => void,
    signal?: AbortSignal,
  ) => Promise<void>;
  /**
   * `hasAnswer` when the bank has answered this text before: the caller keeps that answer, so a
   * failure is passed on instead of being made up for with less.
   */
  search: (text: string, signal?: AbortSignal, hasAnswer?: boolean) => Promise<SearchOutcome>;
}

/** After this many pages the list is drawn again, and then after twice as many each time. */
const FIRST_PROGRESS = 5;

const CANNOT_ASK: ReadonlySet<AppFailure> = new Set(['offline', 'timeout', 'serverUnavailable']);

const idsOf = ({ accounts }: KnownAccounts) => accounts.map(({ id }) => id);

const historyLoader =
  (repository: TransactionsRepository): TransactionsService['completeHistory'] =>
  async (filter, onProgress, signal) => {
    const { accountId } = filter;
    const isIncomplete = async () =>
      needsHistory(filter, horizonOf(windowsOf(await repository.windows(), accountId)));
    let nextProgress = FIRST_PROGRESS;
    try {
      for (let round = 1; await isIncomplete(); round += 1) {
        await repository.backfill(accountId, signal);
        if (round !== nextProgress) continue;
        nextProgress *= 2;
        onProgress();
      }
    } finally {
      // Also after a failure: the pages that came before it belong on the screen.
      onProgress();
    }
  };

export function createTransactionsService(
  repository: TransactionsRepository,
  accounts: AccountSource,
): TransactionsService {
  return {
    list: repository.list,
    windows: repository.windows,
    find: repository.find,
    accounts: accounts.saved,
    refresh: async (signal) => {
      await repository.refresh(idsOf(await accounts.refresh(signal)), signal);
    },
    loadOlder: repository.loadOlder,
    completeHistory: historyLoader(repository),
    search: async (text, signal, hasAnswer = false) => {
      try {
        // The bank knows the accounts too, when this phone cannot read them.
        const saved = await accounts.saved().catch(() => null);
        const known = saved ?? (await accounts.refresh(signal));
        return { in: 'found', ...(await repository.search(text, idsOf(known), signal)) };
      } catch (error) {
        // Without the bank, what is on this phone is better than nothing, and the screen says so.
        if (!hasAnswer && CANNOT_ASK.has(failureIn(error))) return { in: 'saved' };
        throw error;
      }
    },
  };
}
