import { ApiError, type Send } from '@moneta/networking';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';

import { PersonDatabase } from '@/database';
import { createTestFile } from '@/database/test-file';
import { createI18n } from '@/i18n/create-i18n';

import { createAccounts } from '..';
import { AccountsProvider } from './accounts-context';
import { AccountsScreen } from './AccountsScreen';

const MAIN = { id: 'a', name: 'Main', type: 'current', currency: 'EUR', balance: '10.50' };

/** The screen on real SQLite. `answer` is what the bank says, or an error. */
async function start(answer: unknown, language: 'en' | 'ar' = 'en') {
  const bank = { answer };
  const send: Send = (request) =>
    bank.answer instanceof Error
      ? Promise.reject(bank.answer)
      : Promise.resolve(request.parse({ items: bank.answer }));
  const people = new PersonDatabase(createTestFile());
  people.signedIn('layla');
  const now = () => new Date();
  const accounts = createAccounts({ send, database: people.current, now });
  const queries = new QueryClient({
    // Kept for good, because the timers that throw them away keep Jest running.
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const show = () =>
    render(
      <I18nextProvider i18n={createI18n(language)}>
        <QueryClientProvider client={queries}>
          <AccountsProvider accounts={accounts}>
            <AccountsScreen />
          </AccountsProvider>
        </QueryClientProvider>
      </I18nextProvider>,
    );
  await show();
  return { bank, queries };
}

const OFFLINE = new ApiError({ kind: 'offline' });

it('shows each balance and the total, and says that the rates are not real', async () => {
  await start([MAIN, { ...MAIN, id: 'b', name: 'Dollars', currency: 'USD', balance: '-100.00' }]);
  expect(await screen.findByTestId('account-a')).toHaveTextContent('MainCurrent account€10.50');
  expect(screen.getByTestId('account-b')).toHaveTextContent('DollarsCurrent account-$100.00');
  expect(screen.getByTestId('total')).toHaveTextContent(/-€81\.50.*demo rates/);
  expect(screen.queryByTestId('old-data')).toBeNull();
});

it('keeps what is saved when the bank cannot be reached, and says how old it is', async () => {
  const { bank, queries } = await start([MAIN]);
  await screen.findByTestId('account-a');
  bank.answer = OFFLINE;
  await act(() => queries.invalidateQueries());
  expect(await screen.findByTestId('old-data')).toHaveTextContent(
    /could not be reached\. Last update: Today, /,
  );
  expect(screen.getByTestId('account-a')).toBeOnTheScreen();
  bank.answer = [{ ...MAIN, balance: '11.00' }];
  await act(() => queries.invalidateQueries());
  await waitFor(() => {
    expect(screen.getByTestId('account-a')).toHaveTextContent(/11\.00/);
    expect(screen.queryByTestId('old-data')).toBeNull();
  });
});

it('offers to try again when there is nothing saved', async () => {
  const { bank } = await start(OFFLINE);
  const retry = await screen.findByRole('button', { name: 'Try again' });
  expect(screen.getByText('Could not load')).toBeOnTheScreen();
  bank.answer = [MAIN];
  await fireEvent.press(retry);
  expect(await screen.findByTestId('account-a')).toBeOnTheScreen();
});

it('does not call a person without accounts a failure', async () => {
  await start([]);
  expect(await screen.findByText('No accounts')).toBeOnTheScreen();
});

it('gives no total when an account could not be read', async () => {
  await start([MAIN, { ...MAIN, id: 'b', currency: 'XAU' }]);
  expect(await screen.findByTestId('total')).toHaveTextContent(/There is no total/);
  expect(screen.getByTestId('account-a')).toBeOnTheScreen();
});

it('speaks Arabic', async () => {
  await start([MAIN], 'ar');
  expect(await screen.findByText('حساب جارٍ')).toBeOnTheScreen();
  expect(screen.getByText('الإجمالي')).toBeOnTheScreen();
});
