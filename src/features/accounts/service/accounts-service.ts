import { totalInBase } from '@/core/demo-rates';
import type { Money } from '@/core/money';

import type { Account, AccountsAnswer } from '../domain/account';
import type { AccountsRepository } from './accounts-repository';

export interface AccountsOverview extends AccountsAnswer {
  /** In euros. `null` when an account is missing: no total is better than a wrong one. */
  readonly total: Money | null;
}

export interface AccountsService {
  /** From this phone. `null` when the bank was never asked. */
  overview: () => Promise<AccountsOverview | null>;
  refresh: (signal?: AbortSignal) => Promise<void>;
  /** For the other features: the accounts on this phone. */
  list: () => Promise<readonly Account[]>;
}

export function createAccountsService(repository: AccountsRepository): AccountsService {
  return {
    overview: async () => {
      const saved = await repository.saved();
      if (saved === null) return null;
      const balances = saved.accounts.map(({ balance }) => balance);
      return { ...saved, total: saved.isComplete ? totalInBase(balances) : null };
    },
    refresh: repository.refresh,
    list: async () => (await repository.saved())?.accounts ?? [],
  };
}
