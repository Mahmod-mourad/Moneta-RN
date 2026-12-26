/** The only file of Accounts that the rest of the app may import. */
import { type AccountsSources, createAccountsRepository } from './data/accounts-repository';
import { type AccountsService, createAccountsService } from './service/accounts-service';

export type { Account } from './domain/account';
export { AccountsProvider } from './presentation/accounts-context';
export { AccountsScreen } from './presentation/AccountsScreen';
export { accountsKeys } from './presentation/accounts-keys';

export type Accounts = AccountsService;

export const createAccounts = (sources: AccountsSources): Accounts =>
  createAccountsService(createAccountsRepository(sources));
