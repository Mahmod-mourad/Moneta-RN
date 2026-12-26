import { Money } from '@/core/money';

import { withDays, withoutDays } from './day-rows';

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

it('groups by the day here, and marks the ends of each group', () => {
  expect(
    withDays(rows).map((item) =>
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

it('is one group in an order that mixes the days', () => {
  expect(withoutDays(rows)).toMatchObject([
    { isFirst: true, isLast: false },
    { isFirst: false, isLast: false },
    { isFirst: false, isLast: true },
  ]);
});
