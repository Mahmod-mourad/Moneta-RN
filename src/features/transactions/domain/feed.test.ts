/** Ported from FeedTests.swift in the iOS app. */
import { Money } from '@/core/money';

import {
  appending,
  areLoaded,
  type FeedWindow,
  horizonOf,
  refreshing,
  statusOf,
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
const page = (times: number[], nextCursor: string | null = 'n', skipped?: number) =>
  ({
    rows: times.map(row),
    nextCursor,
    oldestBookedAt: times.length === 0 ? null : at(times.at(-1) ?? 0),
    oldestSkippedAt: skipped === undefined ? null : at(skipped),
  }) satisfies TransactionPage;
const window = (change: Partial<FeedWindow> = {}): FeedWindow => ({
  accountId: 'a',
  nextCursor: 'old',
  oldestBookedAt: at(1),
  oldestSkippedAt: null,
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

it('refuses an older page that ends higher up, but not one that ends at the same moment', () => {
  expect(() => appending(window(), page([2]))).toThrow('not older');
  expect(appending(window(), page([1], 'x'))).toEqual(window({ nextCursor: 'x' }));
});

describe('a row that cannot be shown', () => {
  const marked = window({ oldestSkippedAt: at(5) });
  const after = (newest: TransactionPage, isTouching = true) =>
    refreshing('a', marked, newest, isTouching).window.oldestSkippedAt;

  it('is remembered until the bank sends that part again without it', () => {
    expect(after(page([9, 8]))).toEqual(at(5));
    // More rows of the same moment can be on the next page.
    expect(after(page([9, 5]))).toEqual(at(5));
    expect(after(page([9, 4]))).toBeNull();
    expect(after(page([9]), false)).toBeNull();
  });

  it('is the oldest one of all pages', () => {
    expect(after(page([9, 8], 'n', 9))).toEqual(at(5));
    expect(after(page([9, 4], 'n', 9))).toEqual(at(9));
    expect(appending(marked, page([0])).oldestSkippedAt).toEqual(at(5));
    expect(appending(marked, page([0], 'n', 0)).oldestSkippedAt).toEqual(at(0));
  });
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
    expect([horizonOf([done]), windowsToPage([done])]).toEqual([null, []]);
  });

  it('shows nothing while an account said only that there is more', () => {
    const silent = window({ accountId: 'c', oldestBookedAt: null });
    expect(horizonOf([b, silent])?.getTime()).toBeGreaterThan(Date.UTC(9999, 0));
    expect(windowsToPage([b, silent])).toEqual([silent]);
  });
});

describe('the status', () => {
  const saved = (change: Partial<FeedWindow>, minute: number) => ({
    ...window(change),
    refreshedAt: at(minute),
  });
  const windows = [
    saved({ oldestSkippedAt: at(3) }, 20),
    saved({ accountId: 'b', oldestBookedAt: at(5), nextCursor: null }, 10),
  ];

  it('of all accounts is as old as the one that was asked longest ago', () => {
    expect(statusOf(windows, null)).toEqual({
      updatedAt: at(10),
      hasSkipped: true,
      horizon: at(1),
    });
  });

  it('of one account is about that one alone', () => {
    expect(statusOf(windows, 'b')).toEqual({ updatedAt: at(10), hasSkipped: false, horizon: null });
  });

  it('knows an account of which nothing was ever loaded', () => {
    expect(statusOf(windows, 'new').updatedAt).toBeNull();
  });
});

it('knows whether the bank sent every account that a list is about', () => {
  const windows = [window(), window({ accountId: 'b' })];
  expect(areLoaded(windows, ['a', 'b'])).toBe(true);
  expect(areLoaded(windows, ['a', 'c'])).toBe(false);
  // A person without accounts has nothing to wait for.
  expect(areLoaded([], [])).toBe(true);
});
