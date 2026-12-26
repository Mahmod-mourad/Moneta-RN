import type { Send } from '@moneta/networking';

import { translated } from '@/api/to-app-error';
import type { Database } from '@/database';

import type { AccountsRepository } from '../service/accounts-repository';
import { accountFrom, accountsRequest } from './accounts-api';
import { readAccounts, writeAccounts } from './saved-accounts';

export interface AccountsSources {
  send: Send;
  /** The saved data of whoever is signed in. */
  database: () => Database;
  now: () => Date;
}

export function createAccountsRepository(sources: AccountsSources): AccountsRepository {
  const { send, database, now } = sources;
  // Two screens can ask at the same time, and the first answer can come last.
  let asked = 0;
  let saved = 0;
  return {
    saved: () => translated(() => database().read(readAccounts)),
    refresh: (signal) =>
      translated(async () => {
        const file = database();
        const turn = (asked += 1);
        const items = await send(accountsRequest, signal);
        const accounts = items.map(accountFrom).filter((account) => account !== null);
        const isComplete = accounts.length === items.length;
        await file.write(async (db) => {
          if (turn < saved) return;
          await writeAccounts(db, { accounts, updatedAt: now(), isComplete });
          saved = turn;
        });
      }),
  };
}
