/** Ported from CachedTransactionsRepositoryTests.swift in the iOS app. */
import { ApiError } from '@moneta/networking';

import { horizonOf, statusOf } from '../domain/feed';
import { NO_FILTER } from '../domain/transaction-filter';
import { createTestFeed, START } from './test-bank';

type Rig = ReturnType<typeof createTestFeed>;

const feedOf = async ({ repository }: Rig) => {
  const { rows } = await repository.list({
    filter: NO_FILTER,
    search: null,
    after: null,
    limit: 1000,
  });
  return rows.map(({ bookedAt }) => (bookedAt.getTime() - START) / 60_000);
};
const idsOf = async ({ repository }: Rig) => {
  const request = { filter: NO_FILTER, search: null, after: null, limit: 1000 };
  return (await repository.list(request)).rows.map(({ id }) => id);
};
const more = async ({ repository }: Rig) => horizonOf(await repository.windows()) !== null;
const loadAll = async (rig: Rig) => {
  while (await more(rig)) await rig.repository.loadOlder();
};
const foundIn = async ({ repository }: Rig, text: string) => {
  const search = { text, in: 'found' } as const;
  return (await repository.list({ filter: NO_FILTER, search, after: null, limit: 100 })).rows.map(
    ({ id }) => id,
  );
};
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

describe('the feed', () => {
  it('goes through two accounts in one order, and never puts a row in the middle', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [100, 90, 80, 70, 60, 50, 40]);
    rig.bank.set('b', [95, 45, 35, 25, 15]);
    await rig.repository.refresh(['a', 'b']);
    const seen = [await feedOf(rig)];
    while (await more(rig)) {
      await rig.repository.loadOlder();
      seen.push(await feedOf(rig));
    }
    const all = [100, 95, 90, 80, 70, 60, 50, 45, 40, 35, 25, 15];
    expect(seen.at(-1)).toEqual(all);
    for (const step of seen) expect(step).toEqual(all.slice(0, step.length));
  });

  it('takes new rows, and drops one that the bank took back', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [50, 40, 30, 20]);
    await rig.repository.refresh(['a']);
    await rig.repository.loadOlder();
    rig.bank.set('a', [60, 50, 30, 20]);
    await rig.repository.refresh(['a']);
    expect(await feedOf(rig)).toEqual([60, 50, 30, 20]);
  });

  it('takes the new amount of a row that the bank corrected', async () => {
    const rig = createTestFeed();
    const amount = async () => (await rig.repository.find('a-001'))?.amount.toDecimalString();
    rig.bank.rows['a'] = [{ at: 1, amount: '-10.00' }];
    await rig.repository.refresh(['a']);
    expect(await amount()).toBe('-10.00');
    rig.bank.rows['a'] = [{ at: 1, amount: '-12.50' }];
    await rig.repository.refresh(['a']);
    expect(await amount()).toBe('-12.50');
  });

  it('keeps an older row of the moment at which the newest page ends', async () => {
    const rig = createTestFeed();
    const sameMoment = ['r', 'q', 'p'].map((id) => ({ at: 5, id }));
    rig.bank.rows['a'] = [{ at: 9 }, { at: 8 }, ...sameMoment, { at: 4 }];
    await rig.repository.refresh(['a']);
    await loadAll(rig);
    // The page ends with R again. It says nothing about Q and P.
    await rig.repository.refresh(['a']);
    expect(await idsOf(rig)).toEqual(['a-009', 'a-008', 'r', 'q', 'p', 'a-004']);
  });

  it('has no hole when an older page arrives after the feed started again', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [10, 9, 8, 7, 6, 5]);
    await rig.repository.refresh(['a']);
    rig.bank.holds = ({ cursor }) => cursor !== undefined;
    const older = rig.repository.loadOlder();
    while (rig.bank.held === 0) await settle();
    rig.bank.holds = null;
    const now = [20, 19, 18, 17, 16, 15, 14, 10, 9, 8, 7, 6, 5];
    rig.bank.set('a', now);
    await rig.repository.refresh(['a']);
    rig.bank.release();
    await older;
    expect(await feedOf(rig)).toEqual([20, 19]);
    await loadAll(rig);
    expect(await feedOf(rig)).toEqual(now);
  });

  it('loads the whole history in large pages', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [10, 9, 8, 7]);
    await rig.repository.refresh(['a']);
    await rig.repository.backfill(null);
    expect(await more(rig)).toBe(false);
    expect(rig.bank.requests.map(({ limit }) => limit)).toEqual(['50', '100']);
  });

  it('shows one account as far back as it is complete, and loads only that one', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [100, 90, 80, 70]);
    rig.bank.set('b', [50, 40, 30, 20]);
    await rig.repository.refresh(['a', 'b']);
    const filter = { ...NO_FILTER, accountId: 'b' };
    const ids = async () =>
      (await rig.repository.list({ filter, search: null, after: null, limit: 9 })).rows.map(
        ({ id }) => id,
      );
    // The feed of both ends above 80, because A may have more. B alone is known down to 30.
    expect(await feedOf(rig)).toEqual([100, 90]);
    expect(await ids()).toEqual(['b-050', 'b-040']);
    await rig.repository.backfill('b');
    expect(await ids()).toEqual(['b-050', 'b-040', 'b-030', 'b-020']);
    expect(rig.bank.requests.at(-1)?.account).toBe('b');
    expect(rig.bank.requests).toHaveLength(3);
  });

  it('forgets a closed account, and what a search found in it', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [9, 8, 7, 6]);
    rig.bank.set('b', [8]);
    await rig.repository.refresh(['a', 'b']);
    await rig.repository.search('Shop', ['a', 'b']);
    await rig.repository.refresh(['b']);
    expect(await idsOf(rig)).toEqual(['b-008']);
    expect(await foundIn(rig, 'Shop')).toEqual(['b-008']);
    expect(await more(rig)).toBe(false);
  });

  it('keeps everything when one of the accounts does not answer', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [3, 2, 1]);
    await rig.repository.refresh(['a']);
    rig.bank.set('a', [4]);
    rig.bank.error = new ApiError({ kind: 'offline' });
    await expect(rig.repository.refresh(['a'])).rejects.toMatchObject({ failure: 'offline' });
    expect(await feedOf(rig)).toEqual([3, 2, 1]);
  });

  it('saves all of a page or nothing', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [3, 2, 1]);
    await rig.repository.refresh(['a']);
    rig.bank.set('a', [6]);
    rig.file.failOn = 'INTO feed_windows';
    await expect(rig.repository.refresh(['a'])).rejects.toThrow();
    expect(await feedOf(rig)).toEqual([3, 2, 1]);
  });

  it('stops when the bank gives the same page for ever', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [3, 2, 1]);
    rig.bank.stuckAt = '1';
    await rig.repository.refresh(['a']);
    await expect(rig.repository.backfill('a')).rejects.toBeInstanceOf(Error);
    expect(rig.bank.requests).toHaveLength(2);
    expect(await feedOf(rig)).toEqual([3, 2]);
  });

  it('stops when the bank goes in a circle', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [9, 8, 7, 6, 9, 8, 7]);
    await rig.repository.refresh(['a']);
    await expect(rig.repository.loadOlder()).rejects.toThrow('not older');
    expect(await feedOf(rig)).toEqual([9, 8]);
  });

  it('knows when the bank last sent it', async () => {
    const rig = createTestFeed();
    const updatedAt = async () => statusOf(await rig.repository.windows(), null).updatedAt;
    expect(await updatedAt()).toBeNull();
    await rig.repository.refresh(['a']);
    rig.clock.now += 5000;
    await rig.repository.refresh(['a']);
    expect((await updatedAt())?.getTime()).toBe(START + 5000);
  });

  it('never puts a row between others, although a bank books many at the same moment', async () => {
    const rig = createTestFeed();
    // Such as everything of a day at midnight, in an order that is not the one of the phone.
    rig.bank.rows['a'] = [
      ...['m', 'z'].map((id) => ({ at: 3, id })),
      ...['b', 'd', 'a', 'e', 'c'].map((id) => ({ at: 2, id })),
      ...['y', 'x', 'w'].map((id) => ({ at: 1, id })),
    ];
    await rig.repository.refresh(['a']);
    const seen = [await idsOf(rig)];
    while (await more(rig)) {
      await rig.repository.loadOlder();
      seen.push(await idsOf(rig));
    }
    expect(seen.at(-1)?.join('')).toBe('zmedcbayxw');
    for (const step of seen) expect(step).toEqual(seen.at(-1)?.slice(0, step.length));
  });

  it('is empty for the next person', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [3, 2, 1]);
    await rig.repository.refresh(['a']);
    rig.people.signedOut();
    rig.people.signedIn('sam');
    expect(await feedOf(rig)).toEqual([]);
    expect(await rig.repository.find('a-003')).toBeNull();
  });
});

it('keeps every cent of an amount that a number cannot hold', async () => {
  const rig = createTestFeed();
  rig.bank.rows['a'] = [{ at: 1, amount: '-90071992547409.93' }];
  await rig.repository.refresh(['a']);
  const saved = await rig.repository.find('a-001');
  expect(saved?.amount.toDecimalString()).toBe('-90071992547409.93');
});

describe('a row that cannot be shown exactly', () => {
  it.each([
    ['1.234', 'EUR'],
    ['1e3', 'EUR'],
    ['', 'EUR'],
    ['1,50', 'EUR'],
    ['-1.00', 'XXX'],
    ['-1.00', 'eur'],
    ['999999999999999999.00', 'EUR'],
  ])('is skipped and never guessed: %s %s', async (amount, currency) => {
    const rig = createTestFeed();
    rig.bank.rows['a'] = [{ at: 100 }, { at: 90, amount, currency }, { at: 80 }];
    await rig.repository.refresh(['a']);
    expect(await feedOf(rig)).toEqual([100, 80]);
    expect(statusOf(await rig.repository.windows(), 'a').hasSkipped).toBe(true);
    // Until the bank has corrected it.
    rig.bank.set('a', [100, 90, 80]);
    await rig.repository.refresh(['a']);
    expect(await feedOf(rig)).toEqual([100, 90, 80]);
    expect(statusOf(await rig.repository.windows(), 'a').hasSkipped).toBe(false);
  });

  it('does not end the history, and hides no hole in another account', async () => {
    const rig = createTestFeed({ pageSize: 2 });
    const broken = { amount: 'oops' };
    rig.bank.rows['a'] = [{ at: 100, ...broken }, { at: 90, ...broken }, { at: 80 }, { at: 70 }];
    rig.bank.set('b', [95, 85, 75]);
    await rig.repository.refresh(['a', 'b']);
    // Nothing before 90 yet, although B has 85: A may have rows between them.
    expect(await feedOf(rig)).toEqual([95]);
    await loadAll(rig);
    expect(await feedOf(rig)).toEqual([95, 85, 80, 75, 70]);
  });
});

describe('a search', () => {
  it('asks every account, and cuts the list where it would have a hole', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [100, 90, 80, 70]);
    rig.bank.set('b', [85, 10]);
    expect(await rig.repository.search('Shop', ['a', 'b'])).toEqual({
      isCut: true,
      hasSkipped: false,
    });
    expect(await foundIn(rig, 'Shop')).toEqual(['a-100', 'a-090', 'b-085', 'a-080']);
    expect(await rig.repository.find('b-085')).not.toBeNull();
  });

  it('says when it found a row that cannot be shown', async () => {
    const rig = createTestFeed();
    rig.bank.rows['a'] = [{ at: 1, currency: 'GBP' }];
    expect(await rig.repository.search('Shop', ['a'])).toEqual({ isCut: false, hasSkipped: true });
    expect(await foundIn(rig, 'Shop')).toEqual([]);
  });

  it('leaves the feed alone, so that no gap is hidden', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [3, 2, 1]);
    await rig.repository.refresh(['a']);
    rig.bank.set('a', [20, 19, 18, 17, 3, 2, 1]);
    await rig.repository.search('Shop', ['a']);
    expect(await feedOf(rig)).toEqual([3, 2, 1]);
    await rig.repository.refresh(['a']);
    await loadAll(rig);
    expect(await feedOf(rig)).toEqual([20, 19, 18, 17, 3, 2, 1]);
  });

  it('is not replaced by the late answer to an older one', async () => {
    const rig = createTestFeed();
    rig.bank.rows['a'] = [
      { at: 2, merchant: 'Cafe' },
      { at: 1, merchant: 'Car' },
    ];
    rig.bank.holds = () => true;
    const typing = new AbortController();
    const first = rig.repository.search('Ca', ['a'], typing.signal);
    const second = rig.repository.search('Cafe', ['a']);
    rig.bank.release(1);
    await second;
    typing.abort();
    rig.bank.release();
    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    expect(await foundIn(rig, 'Cafe')).toEqual(['a-002']);
  });

  it('has nothing left of the one before', async () => {
    const rig = createTestFeed();
    rig.bank.rows['a'] = [
      { at: 2, merchant: 'Cafe' },
      { at: 1, merchant: 'Car' },
    ];
    await rig.repository.search('Cafe', ['a']);
    await rig.repository.search('Car', ['a']);
    expect(await foundIn(rig, 'Car')).toEqual(['a-001']);
  });

  it('never shows the rows of one text under another', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [1]);
    await rig.repository.search('Shop', ['a']);
    expect(await foundIn(rig, 'Sho')).toEqual([]);
  });

  it('is not saved when it was given up while it waited to be saved', async () => {
    const rig = createTestFeed();
    rig.bank.set('a', [1]);
    const typing = new AbortController();
    const block = Promise.withResolvers<undefined>();
    const busy = rig.people.current().read(() => block.promise);
    const search = rig.repository.search('Shop', ['a'], typing.signal);
    await settle();
    typing.abort();
    block.resolve(undefined);
    await busy;
    await expect(search).rejects.toMatchObject({ name: 'AbortError' });
    expect(await foundIn(rig, 'Shop')).toEqual([]);
  });
});
