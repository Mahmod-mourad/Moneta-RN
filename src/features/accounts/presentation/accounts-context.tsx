import { createContext, type ReactNode, use } from 'react';

import type { AccountsService } from '../service/accounts-service';

const AccountsContext = createContext<AccountsService | null>(null);

export function AccountsProvider(props: { accounts: AccountsService; children: ReactNode }) {
  return <AccountsContext value={props.accounts}>{props.children}</AccountsContext>;
}

export function useAccounts(): AccountsService {
  const accounts = use(AccountsContext);
  if (accounts === null) throw new Error('AccountsProvider is missing above this component');
  return accounts;
}
