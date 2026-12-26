/** For tests: a bank that pages like the real one, and a phone that saves in real SQLite. */
import { ApiError, type ApiRequest, CancelledError, type Send } from '@moneta/networking';

import { PersonDatabase } from '@/database';
import { createTestFile } from '@/database/test-file';

import { createTransactionsRepository } from './transactions-repository';

export const START = Date.UTC(2026, 0, 1);
const MINUTE = 60_000;

export interface TestRow {
  /** Minutes after `START`. */
  readonly at: number;
  /** For rows of the same moment. Without it the time makes the id: "a-100". */
  readonly id?: string;
  readonly amount?: string;
  readonly currency?: string;
  readonly category?: string;
  readonly merchant?: string;
}

const idOf = (accountId: string, { at, id }: TestRow) =>
  id ?? `${accountId}-${String(at).padStart(3, '0')}`;

const body = (accountId: string, row: TestRow) => ({
  id: idOf(accountId, row),
  bookedAt: new Date(START + row.at * MINUTE).toISOString(),
  description: 'Card payment',
  merchant: row.merchant ?? 'Shop',
  category: row.category ?? 'Dining',
  amount: row.amount ?? '-1.00',
  currency: row.currency ?? 'EUR',
});

/** The rows behind the last one of a page, which the cursor names by its time and its id. */
function olderThan(accountId: string, rows: readonly TestRow[], cursor?: string) {
  if (cursor === undefined) return rows;
  const [at, id] = cursor.split(' ');
  const last = rows.findIndex((row) => idOf(accountId, row) === id);
  // The bank may have taken that row back meanwhile.
  return last < 0 ? rows.filter((row) => row.at < Number(at)) : rows.slice(last + 1);
}

type Query = Partial<Record<'account' | 'limit' | 'cursor' | 'q', string | undefined>>;

class TestBank {
  rows: Record<string, readonly TestRow[]> = {};
  readonly requests: Query[] = [];
  error: ApiError | null = null;
  /** Always the mark of the next page, whatever was asked. */
  stuckAt: string | null = null;
  /** Which requests get the error. */
  failsFor: (query: Query) => boolean = () => true;
  /** The answer to a request that this picks waits for `release`. */
  holds: ((query: Query) => boolean) | null = null;
  private waiting: (() => void)[] = [];

  /** `pageSize` stands for both sizes that the app asks for. */
  constructor(private readonly pageSize: number) {}

  /** `at` for each row, newest first. */
  set(accountId: string, times: readonly number[]): void {
    this.rows[accountId] = times.map((at) => ({ at }));
  }

  get held(): number {
    return this.waiting.length;
  }

  release(index = 0): void {
    this.waiting.splice(index, 1)[0]?.();
  }

  send: Send = async <T>(request: ApiRequest<T>, signal?: AbortSignal) => {
    const accountId = request.path[1] ?? '';
    const query: Query = { account: accountId, ...request.query };
    this.requests.push(query);
    // The bank reads its rows now, and the answer may take long.
    const answer = this.page(accountId, query);
    if (this.holds?.(query)) await new Promise<void>((go) => this.waiting.push(go));
    if (signal?.aborted) throw new CancelledError();
    if (this.error && this.failsFor(query)) throw this.error;
    return request.parse(answer);
  };

  private page(accountId: string, query: Query) {
    const matching = (this.rows[accountId] ?? []).filter(
      ({ merchant = 'Shop' }) => query.q === undefined || merchant.includes(query.q),
    );
    const older = olderThan(accountId, matching, query.cursor);
    const items = older.slice(0, this.pageSize);
    const last = older.length > items.length ? items.at(-1) : undefined;
    return {
      items: items.map((row) => body(accountId, row)),
      nextCursor: this.stuckAt ?? (last ? `${String(last.at)} ${idOf(accountId, last)}` : null),
    };
  }
}

export function createTestFeed({ pageSize = 3 } = {}) {
  const bank = new TestBank(pageSize);
  const file = createTestFile();
  const people = new PersonDatabase(file);
  people.signedIn('layla');
  const clock = { now: START };
  const repository = createTransactionsRepository({
    send: bank.send,
    database: people.current,
    now: () => new Date(clock.now),
  });
  return { bank, file, people, clock, repository };
}
