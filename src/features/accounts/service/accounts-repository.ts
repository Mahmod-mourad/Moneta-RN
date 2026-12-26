import type { AccountsAnswer } from '../domain/account';

/**
 * Every method rejects with an `AppError` when the bank is the problem, with an `AbortError` when
 * the work was given up, and with the error of the database when the phone is.
 */
export interface AccountsRepository {
  /** What was saved last. `null` when the bank was never asked. */
  saved: () => Promise<AccountsAnswer | null>;
  /** Asks the bank and saves its answer, unless a later one is saved already. */
  refresh: (signal?: AbortSignal) => Promise<void>;
}
