import { localDay, startOfDay } from './local-day';
import { activeRules, NO_FILTER, needsHistory, normalized } from './transaction-filter';

it('a day starts and ends at midnight of the calendar here', () => {
  expect(localDay(new Date(2026, 2, 9, 23, 59))).toBe('2026-03-09');
  expect(startOfDay('2026-03-09')).toEqual(new Date(2026, 2, 9));
  expect(startOfDay('2026-02-28', 1)).toEqual(new Date(2026, 2, 1));
});

it('a day with a clock change has its real length', () => {
  // The tests run in the zone of Cairo. Its clocks go from 0:00 to 1:00 on 24 April 2026, and from
  // 24:00 back to 23:00 on 29 October.
  const hours = (day: string) =>
    (startOfDay(day, 1).getTime() - startOfDay(day).getTime()) / 3_600_000;
  expect([hours('2026-04-24'), hours('2026-10-29'), hours('2026-10-30')]).toEqual([23, 25, 24]);
  expect(localDay(startOfDay('2026-04-24'))).toBe('2026-04-24');
});

it('rules about amounts hold only inside one account', () => {
  const filter = { ...NO_FILTER, minimum: 100n, sort: 'largest' } as const;
  expect(normalized(filter)).toEqual(NO_FILTER);
  expect(activeRules(filter)).toBe(0);
  const inside = { ...filter, accountId: 'a' };
  expect(normalized(inside)).toEqual(inside);
  expect(activeRules(inside)).toBe(3);
});

it('counts a range of days as one rule', () => {
  expect(activeRules({ ...NO_FILTER, from: '2026-01-01', through: '2026-01-31' })).toBe(1);
  expect(activeRules({ ...NO_FILTER, categories: ['Rent'], sort: 'oldest' })).toBe(2);
});

it('older rows are needed only when the answer could be wrong without them', () => {
  const horizon = startOfDay('2026-01-10');
  const needs = (change: object) => needsHistory({ ...NO_FILTER, ...change }, horizon);
  expect(needs({})).toBe(false);
  expect(needs({ categories: ['Rent'] })).toBe(true);
  expect(needs({ sort: 'oldest' })).toBe(true);
  expect(needs({ from: '2026-01-11' })).toBe(false);
  expect(needs({ from: '2026-01-11', sort: 'oldest' })).toBe(true);
  // The last page can have ended between two rows that were booked at this same midnight.
  expect(needs({ from: '2026-01-10' })).toBe(true);
  expect(needsHistory({ ...NO_FILTER, sort: 'oldest' }, null)).toBe(false);
});
