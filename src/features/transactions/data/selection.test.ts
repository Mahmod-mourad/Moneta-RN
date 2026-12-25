/** The filter runs in SQL, so it is tested on SQLite. Ported from TransactionFilterTests.swift. */
import { NO_FILTER, type TransactionFilter } from '../domain/transaction-filter';
import { createTestFeed, START, type TestRow } from './test-bank';

const DAY = 24 * 60;
/** The test runs in any time zone, so the rows are placed by the day here. */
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

it('says whether there are more rows than the limit', async () => {
  const { bank, repository } = createTestFeed();
  bank.set('a', [3, 2, 1]);
  await repository.refresh(['a']);
  const list = (limit: number) => repository.list({ filter: NO_FILTER, search: null, limit });
  expect(await list(2)).toMatchObject({
    hasMoreSaved: true,
    rows: [{ id: 'a-003' }, { id: 'a-002' }],
  });
  expect((await list(3)).hasMoreSaved).toBe(false);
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
});
