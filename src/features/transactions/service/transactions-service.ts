import { type AppFailure, failureIn } from '@/core/app-error';
import type { Currency } from '@/core/money';

import { hasMore, horizonOf } from '../domain/feed';
import type { Transaction } from '../domain/transaction';
import { needsHistory, type TransactionFilter } from '../domain/transaction-filter';
import type { ListRequest, SavedList, TransactionsRepository } from './transactions-repository';

/** What this feature needs to know about an account. */
export interface FeedAccount {
  readonly id: string;
  readonly name: string;
  readonly currency: Currency;
}

/** The accounts of the person. Another feature owns them. */
export interface AccountSource {
  /** From this phone, or from the bank when it was never asked. */
  list: (signal?: AbortSignal) => Promise<readonly FeedAccount[]>;
  /** From the bank. */
  refresh: (signal?: AbortSignal) => Promise<readonly FeedAccount[]>;
}

export interface FeedStatus {
  /** `null` when the bank was never asked. */
  readonly updatedAt: Date | null;
  readonly hasMoreAtBank: boolean;
  /** The bank sent rows that this app cannot show exactly. */
  readonly hasSkipped: boolean;
  /** The list goes back to here for now. `null` when it is complete. */
  readonly horizon: Date | null;
}

export interface SearchOutcome {
  /** `saved` when the bank could not be asked. */
  readonly in: 'found' | 'saved';
  /** The bank has more matches than the list shows. */
  readonly isCut: boolean;
}

export interface TransactionsService {
  list: (request: ListRequest) => Promise<SavedList>;
  status: () => Promise<FeedStatus>;
  find: (id: string) => Promise<Transaction | null>;
  accounts: (signal?: AbortSignal) => Promise<readonly FeedAccount[]>;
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
  search: (text: string, signal?: AbortSignal) => Promise<SearchOutcome>;
}

/** After this many pages the list is drawn again, and then after twice as many each time. */
const FIRST_PROGRESS = 5;

const CANNOT_ASK: ReadonlySet<AppFailure> = new Set(['offline', 'timeout', 'serverUnavailable']);

async function statusOf(repository: TransactionsRepository): Promise<FeedStatus> {
  const { windows, updatedAt } = await repository.feed();
  return {
    updatedAt,
    hasMoreAtBank: hasMore(windows),
    hasSkipped: windows.some(({ hasSkipped }) => hasSkipped),
    horizon: horizonOf(windows),
  };
}

export function createTransactionsService(
  repository: TransactionsRepository,
  accounts: AccountSource,
): TransactionsService {
  const status = () => statusOf(repository);
  const idsOf = (list: readonly FeedAccount[]) => list.map(({ id }) => id);
  return {
    list: repository.list,
    status,
    find: repository.find,
    accounts: accounts.list,
    refresh: async (signal) => {
      await repository.refresh(idsOf(await accounts.refresh(signal)), signal);
    },
    loadOlder: repository.loadOlder,
    completeHistory: async (filter, onProgress, signal) => {
      let nextProgress = FIRST_PROGRESS;
      const isIncomplete = async () => needsHistory(filter, (await status()).horizon);
      for (let round = 1; await isIncomplete(); round += 1) {
        await repository.backfill(signal);
        if (round !== nextProgress) continue;
        nextProgress *= 2;
        onProgress();
      }
      onProgress();
    },
    search: async (text, signal) => {
      try {
        const ids = idsOf(await accounts.list(signal));
        return { in: 'found', isCut: await repository.search(text, ids, signal) };
      } catch (error) {
        const failure = failureIn(error);
        // Without the bank, what is on this phone is better than nothing, and the screen says so.
        if (CANNOT_ASK.has(failure)) return { in: 'saved', isCut: false };
        throw error;
      }
    },
  };
}
