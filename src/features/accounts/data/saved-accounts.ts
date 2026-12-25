/** The statements of the accounts tables. Nothing else reads or writes them. */
import { type Currency, Money } from '@/core/money';
import { AMOUNT, amountText, type Reader, type Writer } from '@/database';

import { type Account, accountKind, type AccountsAnswer } from '../domain/account';

interface AccountRow {
  id: string;
  name: string;
  kind: string;
  balance_minor: string;
  currency: Currency;
}

const accountOf = (row: AccountRow): Account => ({
  id: row.id,
  name: row.name,
  kind: accountKind(row.kind),
  balance: Money.of(BigInt(row.balance_minor), row.currency),
});

export async function readAccounts(db: Reader): Promise<AccountsAnswer | null> {
  const [answer] = await db.all<{ updated_at: number; is_complete: number }>(
    'SELECT updated_at, is_complete FROM accounts_answer',
  );
  if (answer === undefined) return null;
  const rows = await db.all<AccountRow>(
    `SELECT id, name, kind, ${amountText('balance_minor')}, currency FROM accounts ORDER BY position`,
  );
  return {
    accounts: rows.map(accountOf),
    updatedAt: new Date(answer.updated_at),
    isComplete: answer.is_complete === 1,
  };
}

/** The new list replaces the saved one, so an account that was closed goes away. */
export async function writeAccounts(db: Writer, answer: AccountsAnswer): Promise<void> {
  await db.run('DELETE FROM accounts');
  for (const [position, account] of answer.accounts.entries()) {
    const { minorUnits, currency } = account.balance;
    await db.run(
      `INSERT INTO accounts (id, position, name, kind, balance_minor, currency)
       VALUES (?, ?, ?, ?, ${AMOUNT}, ?)`,
      [account.id, position, account.name, account.kind, String(minorUnits), currency],
    );
  }
  await db.run('INSERT OR REPLACE INTO accounts_answer VALUES (1, ?, ?)', [
    answer.updatedAt.getTime(),
    answer.isComplete ? 1 : 0,
  ]);
}
