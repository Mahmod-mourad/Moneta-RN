import type { AccountsAnswer } from '../domain/account';

/** Every method rejects with an `AppError`, or with an `AbortError` when it is cancelled. */
export interface AccountsRepository {
  /** What was saved last. `null` when the bank was never asked. */
  saved: () => Promise<AccountsAnswer | null>;
  /** Asks the bank and saves its answer. */
  refresh: (signal?: AbortSignal) => Promise<void>;
}
