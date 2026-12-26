/** The filter runs in SQL, so it is tested on SQLite. Ported from TransactionFilterTests.swift. */
import { NO_FILTER, type TransactionFilter } from '../domain/transaction-filter';
import { createTestFeed, START, type TestRow } from './test-bank';

const DAY = 24 * 60;
/** Where the phone is, which is not where UTC is. */
const midnight = Math.round((new Date(2026, 0, 2).getTime() - START) / 60_000);
const days = (count: number) => midnight + count * DAY;

const ROWS: Record<string, readonly TestRow[]> = {
  a: [
    { at: days(3), amount: '-5.00', merchant: '100% Bio' },
    { at: days(2), amount: '-900.00', category: 'Rent' },
    { at: days(1) - 1, amount: '-1.00', merchant: 'A_B' },
  ],
  b: [{ at: days(1), amount: '20.00' }],
};
const NAMES = new Map([
  [days(3), 'new'],
  [days(2), 'rent'],
  [days(1), 'pay'],
  [days(1) - 1, 'old'],
]);

async function shown(change: Partial<TransactionFilter>, text?: string) {
  const { bank, repository } = createTestFeed({ pageSize: 10 });
  bank.rows = ROWS;
  await repository.refresh(['a', 'b']);
  const search = text === undefined ? null : ({ text, in: 'saved' } as const);
  const { rows } = await repository.list({
    filter: { ...NO_FILTER, ...change },
    search,
    after: null,
    limit: 10,
  });
  return rows.map(({ bookedAt }) => NAMES.get((bookedAt.getTime() - START) / 60_000));
}

it.each<[string, Partial<TransactionFilter>, string[]]>([
  ['both whole days of a range', { from: '2026-01-03', through: '2026-01-04' }, ['rent', 'pay']],
  ['an account and a category', { accountId: 'a', categories: ['Dining'] }, ['new', 'old']],
  ['several categories', { categories: ['Rent', 'Travel'] }, ['rent']],
  ['a size without its sign', { accountId: 'a', minimum: 500n, maximum: 90000n }, ['new', 'rent']],
  ['the largest first', { accountId: 'a', sort: 'largest' }, ['rent', 'new', 'old']],
  ['the smallest first', { accountId: 'a', sort: 'smallest' }, ['old', 'new', 'rent']],
  ['the oldest first', { sort: 'oldest' }, ['old', 'pay', 'rent', 'new']],
  ['no size across accounts', { minimum: 10000n, sort: 'largest' }, ['new', 'rent', 'pay', 'old']],
])('shows %s', async (_what, filter, expected) => {
  expect(await shown(filter)).toEqual(expected);
});

it.each([
  ['bio', ['new']],
  ['%', ['new']],
  ['_', ['old']],
  ['rent', ['rent']],
  ["'; DROP TABLE transactions; --", []],
])('finds what was typed, as it was typed: %s', async (text, expected) => {
  expect(await shown({}, text)).toEqual(expected);
});

describe('a part of the list', () => {
  // Rows of the same minute in two accounts, and rows of the same size in one. The ids do not
  // follow the time.
  const EQUALS: Record<string, readonly TestRow[]> = {
    a: [
      { at: 5, amount: '-5.00' },
      { at: 4, amount: '5.00' },
      { at: 3, amount: '-9.00' },
      { at: 1, amount: '-5.00', id: 'z' },
    ],
    b: [{ at: 5 }, { at: 3 }, { at: 2 }],
  };

  it.each<[string, Partial<TransactionFilter>, string[]]>([
    ['newest', {}, ['b-005', 'a-005', 'a-004', 'b-003', 'a-003', 'b-002', 'z']],
    ['oldest', {}, ['z', 'b-002', 'a-003', 'b-003', 'a-004', 'a-005', 'b-005']],
    ['largest', { accountId: 'a' }, ['a-003', 'a-005', 'a-004', 'z']],
    ['smallest', { accountId: 'a' }, ['a-005', 'a-004', 'z', 'a-003']],
  ])('goes on after the last row, %s first', async (sort, change, expected) => {
    const { bank, repository } = createTestFeed({ pageSize: 10 });
    bank.rows = EQUALS;
    await repository.refresh(['a', 'b']);
    const filter = { ...NO_FILTER, ...change, sort } as TransactionFilter;
    let after: string | null = null;
    for (const [index, id] of expected.entries()) {
      const part = await repository.list({ filter, search: null, after, limit: 1 });
      expect(part.rows).toMatchObject([{ id }]);
      expect(part.hasMoreSaved).toBe(index < expected.length - 1);
      after = id;
    }
  });

  it('is taken from what the bank found, when that is on screen', async () => {
    const { bank, repository } = createTestFeed();
    bank.set('a', [3, 2, 1]);
    await repository.search('Shop', ['a']);
    const search = { text: 'Shop', in: 'found' } as const;
    const { rows } = await repository.list({ filter: NO_FILTER, search, after: 'a-003', limit: 9 });
    expect(rows.map(({ id }) => id)).toEqual(['a-002', 'a-001']);
  });
});

it('reads the feed and one account through an index, without sorting', async () => {
  const { people } = createTestFeed();
  const plan = (where: string) =>
    people.current().read(async (db) => {
      const rows = await db.all<{ detail: string }>(
        `EXPLAIN QUERY PLAN SELECT id FROM transactions WHERE ${where}
         ORDER BY booked_at DESC, id DESC LIMIT 100`,
      );
      return rows.map(({ detail }) => detail).join('; ');
    });
  expect(await plan('booked_at >= 5')).toMatch(/transactions_newest/);
  expect(await plan("account_id = 'a' AND booked_at >= 5")).toMatch(/transactions_of_account/);
  expect(await plan("account_id = 'a'")).not.toMatch(/TEMP B-TREE/);
  // The next part starts at its first row, and does not count its way down to it.
  const next = "(booked_at, id) < (SELECT booked_at, id FROM transactions WHERE id = 'a-1')";
  expect(await plan(next)).toMatch(/transactions_newest \(booked_at<\?\)/);
});
