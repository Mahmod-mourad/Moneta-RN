import type { ApiRequest } from '@moneta/networking';
import { z } from 'zod';

import { CURRENCIES, Money } from '@/core/money';
import { fitsColumn } from '@/database';

import type { TransactionPage } from '../domain/feed';
import type { Transaction } from '../domain/transaction';

const transactionDto = z.object({
  id: z.string().min(1),
  // A row without a time has no place in the list, so then the page is refused.
  bookedAt: z.iso.datetime({ offset: true }).transform((text) => new Date(text)),
  description: z.string(),
  merchant: z.string(),
  category: z.string(),
  amount: z.string(),
  currency: z.string(),
});
const pageDto = z.object({
  items: z.array(transactionDto),
  nextCursor: z.string().min(1).nullable(),
});

/** `null` when the amount cannot be shown exactly. It is never guessed. */
function rowFrom(accountId: string, dto: z.infer<typeof transactionDto>): Transaction | null {
  const currency = CURRENCIES.find((code) => code === dto.currency);
  const amount = currency && Money.parse(dto.amount, currency);
  if (!amount || !fitsColumn(amount.minorUnits)) return null;
  const { id, bookedAt, description, merchant, category } = dto;
  return { id, accountId, bookedAt, description, merchant, category, amount };
}

function pageFrom(accountId: string, body: unknown, cursor?: string): TransactionPage {
  const { items, nextCursor } = pageDto.parse(body);
  // The same page again, and again: the history would never be complete.
  if (nextCursor !== null && nextCursor === cursor) throw new Error('The cursor does not move.');
  const read = items.map((item) => rowFrom(accountId, item));
  const skipped = items.filter((_item, index) => read[index] === null);
  return {
    rows: read.filter((row) => row !== null),
    nextCursor,
    // Also when that row was skipped: the next page starts after it.
    oldestBookedAt: items.at(-1)?.bookedAt ?? null,
    oldestSkippedAt: skipped.at(-1)?.bookedAt ?? null,
  };
}

export const PAGE_SIZE = 50;
/** The most that the bank sends at once. */
export const LARGEST_PAGE = 100;

interface PageOptions {
  limit?: number;
  cursor?: string;
  search?: string;
}

export const pageRequest = (
  accountId: string,
  { limit = PAGE_SIZE, cursor, search }: PageOptions = {},
): ApiRequest<TransactionPage> => ({
  method: 'GET',
  path: ['accounts', accountId, 'transactions'],
  query: { limit: String(limit), cursor, q: search },
  parse: (body) => pageFrom(accountId, body, cursor),
});
