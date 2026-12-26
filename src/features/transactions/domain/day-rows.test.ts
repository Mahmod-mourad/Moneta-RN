import { Money } from '@/core/money';

import { withDays, withoutDays } from './day-rows';
import type { Transaction } from './transaction';

const row = (id: string, bookedAt: Date) => ({
  id,
  accountId: 'a',
  bookedAt,
  description: '',
  merchant: '',
  category: '',
  amount: Money.of(1n, 'EUR'),
});
const rows = [
  row('late', new Date(2026, 0, 2, 23, 59)),
  row('early', new Date(2026, 0, 2, 0, 0)),
  row('before', new Date(2026, 0, 1, 23, 59)),
];

const [late, early, before] = rows as [Transaction, Transaction, Transaction];

it('groups by the day here, and marks the ends of each group', () => {
  expect(
    withDays([rows]).map((item) =>
      item.type === 'day' ? item.day : [item.transaction.id, item.isFirst, item.isLast],
    ),
  ).toEqual([
    '2026-01-02',
    ['late', true, false],
    ['early', false, true],
    '2026-01-01',
    ['before', true, true],
  ]);
});

it.each([
  ['in the middle of a day', [[late], [early, before]]],
  ['between two days', [[late, early], [before]]],
  ['with parts that are empty', [[], [late], [], [early], [before], []]],
])('gives the same groups when the rows are cut %s', (_where, parts) => {
  expect(withDays(parts)).toEqual(withDays([[...rows]]));
});

it('leaves what is grouped alone when a part is added under it', () => {
  const [first, second, third] = [[late], [early], [before]];
  const two = withDays([first, second]);
  const three = withDays([first, second, third]);
  expect(three.map((item, index) => item === two[index])).toEqual([
    // The day, "late" and "early". Nothing about them is new, so they are not made again.
    ...[true, true, true],
    // "before" and its day.
    ...[false, false],
  ]);
  // Only an end of a group that is no end any more is.
  expect(withDays([first]).at(-1)).toMatchObject({ transaction: late, isLast: true });
  expect(two[1]).toMatchObject({ transaction: late, isLast: false });
});

it('is one group in an order that mixes the days', () => {
  expect(withoutDays([[late, early], [before]])).toMatchObject([
    { isFirst: true, isLast: false },
    { isFirst: false, isLast: false },
    { isFirst: false, isLast: true },
  ]);
});
