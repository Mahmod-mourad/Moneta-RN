/** The answer to one search. The next one replaces it. */
import type { Reader, Writer } from '@/database';

import type { TransactionPage } from '../domain/feed';
import type { FoundRows } from '../service/transactions-repository';
import { saveRows } from './rows';

/** Where an account has more than it sent, the whole list is cut, so that it has no hole. */
export async function takeFound(
  db: Writer,
  text: string,
  pages: readonly TransactionPage[],
): Promise<FoundRows> {
  const cuts = pages
    .filter(({ nextCursor }) => nextCursor !== null)
    .map(({ oldestBookedAt }) => oldestBookedAt?.getTime() ?? 0);
  const limit = Math.max(Number.MIN_SAFE_INTEGER, ...cuts);
  const rows = pages.flatMap((page) => page.rows).filter((row) => row.bookedAt.getTime() >= limit);
  await db.run('DELETE FROM found');
  await saveRows(db, 'found', rows);
  await db.run('INSERT OR REPLACE INTO search_answer VALUES (1, ?)', [text]);
  return {
    isCut: cuts.length > 0,
    hasSkipped: pages.some(({ oldestSkippedAt }) => oldestSkippedAt !== null),
  };
}

export async function isAnswerTo(db: Reader, text: string): Promise<boolean> {
  const rows = await db.all('SELECT 1 FROM search_answer WHERE text = ?', [text]);
  return rows.length > 0;
}
