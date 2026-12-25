/** Ported from FeedTests.swift in the iOS app. */
import { Money } from '@/core/money';

import {
  appending,
  type FeedWindow,
  hasMore,
  horizonOf,
  refreshing,
  type TransactionPage,
  windowsToPage,
} from './feed';

const at = (minute: number) => new Date(minute * 60_000);
const row = (minute: number) => ({
  id: String(minute),
  accountId: 'a',
  bookedAt: at(minute),
  description: '',
  merchant: '',
  category: '',
  amount: Money.of(1n, 'EUR'),
});
const page = (times: number[], nextCursor: string | null = 'n'): TransactionPage => ({
  rows: times.map(row),
  nextCursor,
  oldestBookedAt: times.length === 0 ? null : at(times.at(-1) ?? 0),
  hasSkipped: false,
});
const window = (change: Partial<FeedWindow> = {}): FeedWindow => ({
  accountId: 'a',
  nextCursor: 'old',
  oldestBookedAt: at(1),
  hasSkipped: false,
  ...change,
});

describe('the newest page', () => {
  it('starts the window of a new account', () => {
    const { window: started } = refreshing('a', null, page([9]), false);
    expect(started).toEqual(window({ nextCursor: 'n', oldestBookedAt: at(9) }));
  });

  it('keeps the older rows and the cursor when it touches what is saved', () => {
    expect(refreshing('a', window(), page([9, 8]), true)).toEqual({
      window: window(),
      deleteNewerThan: at(8),
    });
  });

  it.each([
    ['it does not reach the saved rows', page([9]), false],
    ['it is the whole history', page([8], null), true],
    ['the account is empty now', page([], null), false],
  ])('starts again when %s', (_why, newest, isTouching) => {
    const change = refreshing('a', window(), newest, isTouching);
    expect(change.deleteNewerThan).toBeNull();
    expect(change.window).toMatchObject({
      nextCursor: newest.nextCursor,
      oldestBookedAt: newest.oldestBookedAt,
    });
  });
});

it('an older page moves the window back, and an empty one keeps its end', () => {
  expect(appending(window(), page([0], 'x'))).toEqual(
    window({ nextCursor: 'x', oldestBookedAt: at(0) }),
  );
  expect(appending(window(), page([], null))).toEqual(window({ nextCursor: null }));
});

it('remembers a skipped row until the window starts again', () => {
  const marked = window({ hasSkipped: true });
  expect(appending(marked, page([0])).hasSkipped).toBe(true);
  expect(refreshing('a', marked, page([9]), true).window.hasSkipped).toBe(true);
  expect(refreshing('a', marked, page([9]), false).window.hasSkipped).toBe(false);
});

describe('the horizon', () => {
  const b = window({ accountId: 'b', oldestBookedAt: at(5) });

  it('is where the account that reaches back least ends', () => {
    expect(horizonOf([window(), b])).toEqual(at(5));
    expect(windowsToPage([window(), b])).toEqual([b]);
  });

  it('is not held back by a complete account', () => {
    const done = { ...b, nextCursor: null };
    expect(horizonOf([window(), done])).toEqual(at(1));
    expect([horizonOf([done]), windowsToPage([done]), hasMore([done])]).toEqual([null, [], false]);
  });

  it('shows nothing while an account said only that there is more', () => {
    const silent = window({ accountId: 'c', oldestBookedAt: null });
    expect(horizonOf([b, silent])?.getTime()).toBeGreaterThan(Date.UTC(9999, 0));
    expect(windowsToPage([b, silent])).toEqual([silent]);
  });
});
