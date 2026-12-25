/** Ported from CachedAccountsRepositoryTests.swift and AccountsListTests.swift in the iOS app. */
import { ApiError, type Send } from '@moneta/networking';

import { PersonDatabase } from '@/database';
import { createTestFile } from '@/database/test-file';

import { createAccountsService } from '../service/accounts-service';
import { createAccountsRepository } from './accounts-repository';

const MAIN = { id: 'acc_main', name: 'Main', type: 'current', currency: 'EUR', balance: '10.50' };
const TRAVEL = { id: 'acc_usd', name: 'Travel', type: 'travel', currency: 'USD', balance: '-3.00' };

function start(items: unknown = [MAIN, TRAVEL]) {
  const bank = { items, error: null as Error | null, before: Promise.resolve() };
  const send: Send = async (request) => {
    await bank.before;
    if (bank.error) throw bank.error;
    return request.parse({ items: bank.items });
  };
  const people = new PersonDatabase(createTestFile());
  people.signedIn('layla');
  const now = () => new Date('2026-12-26T10:00:00Z');
  const repository = createAccountsRepository({ send, database: people.current, now });
  return { bank, people, repository, service: createAccountsService(repository) };
}

it('has nothing before the bank was asked, which is not the same as no accounts', async () => {
  const { bank, service } = start();
  expect(await service.overview()).toBeNull();
  bank.items = [];
  await service.refresh();
  expect(await service.overview()).toMatchObject({ accounts: [], isComplete: true });
});

it('saves what the bank answered, in its order, with the time', async () => {
  const { service } = start();
  await service.refresh();
  const overview = await service.overview();
  expect(overview?.updatedAt.toISOString()).toBe('2026-12-26T10:00:00.000Z');
  expect(
    overview?.accounts.map(({ id, kind, balance }) => [
      id,
      kind,
      balance.toDecimalString(),
      balance.currency,
    ]),
  ).toEqual([
    ['acc_main', 'current', '10.50', 'EUR'],
    ['acc_usd', 'travel', '-3.00', 'USD'],
  ]);
  // 10.50 less 3.00 dollars at 0.92
  expect(overview?.total?.toDecimalString()).toBe('7.74');
});

it('keeps the saved accounts when the bank cannot be reached', async () => {
  const { bank, service } = start();
  await service.refresh();
  bank.error = new ApiError({ kind: 'offline' });
  await expect(service.refresh()).rejects.toMatchObject({ failure: 'offline' });
  expect(await service.list()).toHaveLength(2);
});

it('forgets an account that was closed', async () => {
  const { bank, service } = start();
  await service.refresh();
  bank.items = [TRAVEL];
  await service.refresh();
  expect((await service.list()).map(({ id }) => id)).toEqual(['acc_usd']);
});

it('keeps every cent of a balance that a number cannot hold', async () => {
  const { service } = start([{ ...MAIN, balance: '90071992547409.93' }]);
  await service.refresh();
  expect((await service.list())[0]?.balance.toDecimalString()).toBe('90071992547409.93');
});

it.each([
  ['a currency it does not know', { ...MAIN, currency: 'XAU' }],
  ['a balance with three decimals', { ...MAIN, balance: '1.005' }],
  ['a balance too large for the phone', { ...MAIN, balance: '999999999999999999.00' }],
])('gives no total when the bank sends %s, and shows the rest', async (_name, broken) => {
  const { service } = start([broken, TRAVEL]);
  await service.refresh();
  const overview = await service.overview();
  expect(overview?.accounts.map(({ id }) => id)).toEqual(['acc_usd']);
  expect(overview?.total).toBeNull();
});

it('shows an account of a kind it does not know', async () => {
  const { service } = start([{ ...MAIN, type: 'crypto' }]);
  await service.refresh();
  expect((await service.list())[0]?.kind).toBe('other');
});

it('does not save the answer for one person in the file of the next', async () => {
  const { bank, people, service } = start();
  let answer = (): void => undefined;
  bank.before = new Promise((resolve) => {
    answer = resolve;
  });
  const late = service.refresh();
  people.signedOut();
  people.signedIn('sam');
  answer();
  await expect(late).rejects.toThrow('closed');
  expect(await service.overview()).toBeNull();
});
