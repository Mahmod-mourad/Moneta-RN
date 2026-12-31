/** The only file of Transactions that the rest of the app may import. */
import {
  createTransactionsRepository,
  type TransactionsSources,
} from './data/transactions-repository';
import {
  type AccountSource,
  createTransactionsService,
  type TransactionsService,
} from './service/transactions-service';

export { FilterProvider } from './presentation/filter-context';
export { FilterScreen } from './presentation/FilterScreen';
export { TransactionScreen } from './presentation/TransactionScreen';
export { transactionsKeys } from './presentation/transactions-keys';
export { TransactionsProvider } from './presentation/transactions-context';
export { TransactionsScreen } from './presentation/TransactionsScreen';
export type { AccountSource } from './service/transactions-service';

export type Transactions = TransactionsService;

export const createTransactions = (
  sources: TransactionsSources & { accounts: AccountSource },
): Transactions =>
  createTransactionsService(createTransactionsRepository(sources), sources.accounts);
