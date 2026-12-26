import { AppError } from '@/core/app-error';

import { NO_FILTER } from '../domain/transaction-filter';
import type { TransactionsRepository } from './transactions-repository';
import { createTransactionsService, type KnownAccounts } from './transactions-service';

const MAIN = { id: 'a', name: 'Main', currency: 'EUR' } as const;

/** A bank with this many older pages. */
function start(pages = 0) {
  const left = { pages };
  const repository = {
    list: jest.fn(),
    find: jest.fn(),
    windows: jest.fn(() =>
      Promise.resolve([
        {
          accountId: 'a',
          nextCursor: left.pages > 0 ? 'next' : null,
          oldestBookedAt: new Date(2026, 0, left.pages + 1),
          oldestSkippedAt: null,
          refreshedAt: new Date(2026, 0, 31),
        },
      ]),
    ),
    refresh: jest.fn(() => Promise.resolve()),
    loadOlder: jest.fn(() => Promise.resolve()),
    backfill: jest.fn(() => Promise.resolve(void (left.pages -= 1))),
    search: jest.fn(() => Promise.resolve({ isCut: true, hasSkipped: true })),
  } satisfies TransactionsRepository;
  const known: KnownAccounts = { accounts: [MAIN], isComplete: true };
  const accounts = {
    saved: jest.fn<Promise<KnownAccounts | null>, []>(() => Promise.resolve(known)),
    refresh: jest.fn(() => Promise.resolve(known)),
  };
  return { repository, accounts, service: createTransactionsService(repository, accounts) };
}

it('refreshes the accounts that the person has now', async () => {
  const { repository, accounts, service } = start();
  await service.refresh();
  expect(accounts.refresh).toHaveBeenCalledTimes(1);
  expect(repository.refresh).toHaveBeenCalledWith(['a'], undefined);
});

describe('the history for a filter', () => {
  const RENT = { ...NO_FILTER, categories: ['Rent'] };

  it('is loaded to the end, and the list is drawn again now and then', async () => {
    const { repository, service } = start(12);
    const at: number[] = [];
    await service.completeHistory(RENT, () => at.push(repository.backfill.mock.calls.length));
    expect(at).toEqual([5, 10, 12]);
  });

  it('is loaded only as far back as the days ask for', async () => {
    const { repository, service } = start(12);
    await service.completeHistory({ ...NO_FILTER, from: '2026-01-10' }, jest.fn());
    // The oldest row is from January 13 at first. The page that ends on the 9th is the last one.
    expect(repository.backfill).toHaveBeenCalledTimes(4);
  });

  it('shows what did arrive when a page fails', async () => {
    const { repository, service } = start(3);
    const failure = new AppError('offline');
    repository.backfill.mockResolvedValueOnce(undefined).mockRejectedValueOnce(failure);
    const draw = jest.fn();
    await expect(service.completeHistory(RENT, draw)).rejects.toBe(failure);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('is left alone without a filter', async () => {
    const { repository, service } = start(12);
    await service.completeHistory(NO_FILTER, jest.fn());
    expect(repository.backfill).not.toHaveBeenCalled();
  });
});

describe('a search', () => {
  it('asks for the accounts on this phone, and tells what the bank said', async () => {
    const { repository, accounts, service } = start();
    expect(await service.search('rent')).toEqual({ in: 'found', isCut: true, hasSkipped: true });
    expect(repository.search).toHaveBeenCalledWith('rent', ['a'], undefined);
    expect(accounts.refresh).not.toHaveBeenCalled();
  });

  it('asks the bank for them when this phone knows none yet', async () => {
    const { repository, accounts, service } = start();
    accounts.saved.mockResolvedValue(null);
    await service.search('rent');
    expect(repository.search).toHaveBeenCalledWith('rent', ['a'], undefined);
  });

  it.each(['offline', 'timeout', 'serverUnavailable'] as const)(
    'looks on this phone when the bank cannot be asked: %s',
    async (failure) => {
      const { repository, service } = start();
      repository.search.mockRejectedValue(new AppError(failure));
      expect(await service.search('rent')).toEqual({ in: 'saved' });
    },
  );

  it.each([
    new AppError('sessionExpired'),
    new AppError('rejected'),
    new DOMException('', 'AbortError'),
  ])('passes on any other error: %s', async (error) => {
    const { repository, service } = start();
    repository.search.mockRejectedValue(error);
    await expect(service.search('rent')).rejects.toBe(error);
  });
});
