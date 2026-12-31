/** What a push about a transfer opens. */
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';

import { createTestQueryClient } from '@/api/test-query-client';
import { AppError } from '@/core/app-error';
import { createI18n } from '@/i18n/create-i18n';

import { testReceipt } from '../domain/test-transfer';
import { createTestFlow } from '../service/fake-ports';
import { createReadTransfer } from '../service/read-transfer';
import { SentTransferScreen } from './SentTransferScreen';
import { TransfersProvider } from './transfers-context';

function open(id: string, status: Parameters<typeof testReceipt>[0] = 'pending') {
  const { bank, phone, start } = createTestFlow();
  bank.transfers.set('key', testReceipt(status, { id: 'trf_1' }));
  const read = createReadTransfer(bank, () => (phone.balanceChanges += 1));
  const accounts = { saved: () => Promise.resolve(null), refresh: () => Promise.resolve() };
  const queries = createTestQueryClient();
  const show = () =>
    render(
      <I18nextProvider i18n={createI18n('en')}>
        <QueryClientProvider client={queries}>
          <TransfersProvider transfers={{ flow: start(), accounts, read }}>
            <SentTransferScreen id={id} />
          </TransfersProvider>
        </QueryClientProvider>
      </I18nextProvider>,
    );
  return { bank, phone, queries, show };
}

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

it('follows a transfer until the bank has settled it, and then the balances are asked again', async () => {
  const { bank, phone, show } = open('trf_1');
  await show();
  expect(await screen.findByTestId('transfer-pending')).toBeOnTheScreen();
  expect(phone.balanceChanges).toBe(0);
  bank.transfers.set('key', testReceipt('completed', { id: 'trf_1' }));
  await act(() => jest.advanceTimersByTimeAsync(1500));
  expect(await screen.findByTestId('transfer-completed')).toBeOnTheScreen();
  expect(phone.balanceChanges).toBe(1);
  const asked = bank.log.length;
  await act(() => jest.advanceTimersByTimeAsync(60_000));
  expect(bank.log).toHaveLength(asked);
  // It can only look: there is nothing to confirm, and no new transfer to start.
  expect(screen.queryAllByRole('button')).toEqual([]);
});

it('keeps what it showed when the bank cannot be asked any more, and says so', async () => {
  const { bank, show } = open('trf_1');
  await show();
  await screen.findByTestId('transfer-pending');
  bank.error = new AppError('offline');
  await act(() => jest.advanceTimersByTimeAsync(1500));
  expect(await screen.findByText(/The bank could not be asked/)).toBeOnTheScreen();
  expect(screen.getByTestId('transfer-pending')).toBeOnTheScreen();
});

it('says that there is no such transfer, also when it is somebody else’s', async () => {
  const { show } = open('trf_2');
  await show();
  expect(await screen.findByText('No such transfer')).toBeOnTheScreen();
});

it('never asks the bank about something that is no id', async () => {
  const { bank, show } = open('../me');
  await show();
  expect(screen.getByText('No such transfer')).toBeOnTheScreen();
  expect(bank.log).toEqual([]);
});

it('can be tried again when the first question had no answer', async () => {
  const { bank, show } = open('trf_1', 'failed');
  bank.error = new AppError('offline');
  await show();
  const again = await screen.findByRole('button', { name: 'Try again' });
  bank.error = null;
  await fireEvent.press(again);
  expect(await screen.findByTestId('transfer-failed')).toHaveTextContent(/did not go through/);
});
