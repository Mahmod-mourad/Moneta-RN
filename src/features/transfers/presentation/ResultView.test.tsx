import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, screen } from '@testing-library/react-native';

import { AppError } from '@/core/app-error';

import type { Refusal } from '../domain/receipt';
import { testReceipt } from '../domain/test-transfer';
import { press, showReview } from '../test-screens';

const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

/** On its way, with a bank that settles it when the test says so. */
async function showPending() {
  const all = await showReview();
  jest.useFakeTimers();
  await press('transfer-confirm');
  await wait(0);
  expect(screen.getByTestId('transfer-pending')).toBeOnTheScreen();
  const settle = (status: 'completed' | 'failed') => {
    for (const [key, { id }] of all.bank.transfers) {
      all.bank.transfers.set(key, testReceipt(status, { id }));
    }
  };
  const questions = () => all.bank.log.filter((name) => name === 'byId').length;
  return { ...all, settle, questions };
}

afterEach(() => {
  jest.useRealTimers();
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
});

it.each([
  ['completed', /Sent.*The money has arrived/],
  ['failed', /The bank declined it.*The money is back in your account/],
] as const)('follows it until the bank has settled it: %s', async (end, words) => {
  const { settle, questions, phone } = await showPending();
  await wait(1100);
  settle(end);
  await wait(6000);
  expect(screen.getByTestId(`transfer-${end}`)).toHaveTextContent(words);
  const asked = questions();
  await wait(60_000);
  expect(questions()).toBe(asked);
  // Once when it was sent, once when it was settled.
  expect(phone.balanceChanges).toBe(2);
});

it('asks nothing after the screen was left', async () => {
  const { questions, view } = await showPending();
  await wait(2500);
  expect(questions()).toBeGreaterThan(1);
  await view.unmount();
  const asked = questions();
  await wait(60_000);
  expect(questions()).toBe(asked);
});

it('asks nothing while the app is in the background', async () => {
  const { questions } = await showPending();
  await wait(1100);
  await act(() => {
    focusManager.setFocused(false);
  });
  const asked = questions();
  await wait(60_000);
  expect(questions()).toBe(asked);
});

it('gives up asking after two minutes', async () => {
  const { questions } = await showPending();
  await wait(180_000);
  const asked = questions();
  await wait(180_000);
  expect(questions()).toBe(asked);
  expect(asked).toBeLessThan(30);
});

it('leaves a pending transfer for a new one', async () => {
  await showReview();
  await press('transfer-confirm');
  await screen.findByTestId('transfer-pending');
  await press('transfer-new');
  expect(await screen.findByTestId('transfer-amount')).toHaveProp('value', '');
});

it('keeps the form closed until the bank said what became of it', async () => {
  const { bank } = await showReview();
  bank.submits = ['arrives'];
  bank.byKey = () => Promise.reject(new AppError('offline'));
  await press('transfer-confirm');
  expect(await screen.findByTestId('transfer-unknown')).toHaveTextContent(/It may have arrived/);
  expect(screen.getByTestId('transfer-notice-noAnswer')).toHaveTextContent(
    'The bank did not answer in time.',
  );
  expect(screen.queryByTestId('transfer-amount')).toBeNull();
  expect(screen.queryByTestId('transfer-new')).toBeNull();
  await press('transfer-check');
  expect(await screen.findByTestId('transfer-notice-statusUnavailable')).toBeOnTheScreen();
  bank.byKey = (key) => Promise.resolve(bank.transfers.get(key) ?? null);
  await press('transfer-check');
  expect(await screen.findByTestId('transfer-pending')).toBeOnTheScreen();
  expect([bank.sent.length, bank.transfers.size]).toEqual([1, 1]);
});

it.each<[Refusal, RegExp]>([
  ['insufficientFunds', /There is not enough money/],
  ['limitExceeded', /more than you may send in one transfer/],
  ['invalidIban', /does not know this IBAN/],
  ['sameAccount', /the account it comes from/],
  ['approvalInvalid', /Your approval did not fit/],
])('says why the bank refused it: %s', async (reason, words) => {
  const { bank } = await showReview();
  bank.submits = [{ kind: 'rejected', reason }];
  await press('transfer-confirm');
  expect(await screen.findByTestId(`transfer-refused-${reason}`)).toHaveTextContent(words);
  await press('transfer-correct');
  expect(await screen.findByTestId('transfer-amount')).toHaveProp('value', '25.00');
});

it('says that a cancelled transfer was not sent', async () => {
  const { bank } = await showReview();
  await press('transfer-cancel');
  expect(await screen.findByTestId('transfer-cancelled')).toHaveTextContent(/Nothing was sent/);
  expect(bank.sent).toHaveLength(0);
});
