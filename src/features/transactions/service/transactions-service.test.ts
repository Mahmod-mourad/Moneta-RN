import { AppError } from '@/core/app-error';

import { NO_FILTER } from '../domain/transaction-filter';
import type { TransactionsRepository } from './transactions-repository';
import { createTransactionsService } from './transactions-service';

const MAIN = { id: 'a', name: 'Main', currency: 'EUR' } as const;

/** A bank with this many older pages. */
function start(pages = 0) {
  const left = { pages };
  const repository = {
    list: jest.fn(),
    find: jest.fn(),
    feed: jest.fn(() =>
      Promise.resolve({
        updatedAt: null,
        windows: [
          {
            accountId: 'a',
            nextCursor: left.pages > 0 ? 'next' : null,
            oldestBookedAt: new Date(2026, 0, left.pages + 1),
            hasSkipped: false,
          },
        ],
      }),
    ),
    refresh: jest.fn(() => Promise.resolve()),
    loadOlder: jest.fn(() => Promise.resolve()),
    backfill: jest.fn(() => Promise.resolve(void (left.pages -= 1))),
    search: jest.fn(() => Promise.resolve(false)),
  } satisfies TransactionsRepository;
  const accounts = {
    list: jest.fn(() => Promise.resolve([MAIN])),
    refresh: jest.fn(() => Promise.resolve([MAIN])),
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
    expect(repository.backfill).toHaveBeenCalledTimes(3);
  });

  it('is left alone without a filter', async () => {
    const { repository, service } = start(12);
    await service.completeHistory(NO_FILTER, jest.fn());
    expect(repository.backfill).not.toHaveBeenCalled();
  });
});

describe('a search', () => {
  it.each(['offline', 'timeout', 'serverUnavailable'] as const)(
    'looks on this phone when the bank cannot be asked: %s',
    async (failure) => {
      const { repository, service } = start();
      repository.search.mockRejectedValue(new AppError(failure));
      expect(await service.search('rent')).toEqual({ in: 'saved', isCut: false });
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
