import { ApiError, type Send } from '@moneta/networking';
import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';

import { createTestQueryClient } from '@/api/test-query-client';
import { PersonDatabase } from '@/database';
import { createTestFile } from '@/database/test-file';
import { pullDown } from '@/design-system/test-pull';
import { createI18n } from '@/i18n/create-i18n';

import { createAccounts } from '..';
import { AccountsProvider } from './accounts-context';
import { AccountsScreen } from './AccountsScreen';

interface Options {
  language?: 'en' | 'ar';
  /** The file on the phone cannot be opened. */
  isBroken?: boolean;
}

const MAIN = { id: 'a', name: 'Main', type: 'current', currency: 'EUR', balance: '10.50' };

/** The screen on real SQLite. `answer` is what the bank says, an error, or `null` for silence. */
async function start(answer: unknown, { language = 'en', isBroken = false }: Options = {}) {
  const bank = { answer };
  const send: Send = (request) => {
    if (bank.answer === null) return new Promise(() => undefined);
    return bank.answer instanceof Error
      ? Promise.reject(bank.answer)
      : Promise.resolve(request.parse({ items: bank.answer }));
  };
  const file = createTestFile();
  const people = new PersonDatabase({
    ...file,
    open: () => (isBroken ? Promise.reject(new Error('disk I/O error')) : file.open()),
  });
  people.signedIn('layla');
  const now = () => new Date();
  const accounts = createAccounts({ send, database: people.current, now });
  const queries = createTestQueryClient();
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
const TOO_MANY = new ApiError({ kind: 'rateLimited', retryAfterMs: null });

it('shows each balance and the total, and says that the rates are not real', async () => {
  await start([MAIN, { ...MAIN, id: 'b', name: 'Dollars', currency: 'USD', balance: '-100.00' }]);
  expect(await screen.findByTestId('account-a')).toHaveTextContent('MainCurrent account€10.50');
  expect(screen.getByTestId('account-b')).toHaveTextContent('DollarsCurrent account-$100.00');
  expect(screen.getByTestId('total')).toHaveTextContent(/-€81\.50.*demo rates/);
  expect(screen.queryByTestId('old-data')).toBeNull();
});

it.each([
  [OFFLINE, /could not be reached.*Last update: Today, /],
  [TOO_MANY, /Too many tries.*Last update: Today, /],
])('keeps what is saved after "%s", and says why it is old', async (error, words) => {
  const { bank } = await start([MAIN]);
  await screen.findByTestId('account-a');
  bank.answer = error;
  await pullDown('total');
  expect(await screen.findByTestId('old-data')).toHaveTextContent(words);
  expect(screen.getByTestId('account-a')).toBeOnTheScreen();
  bank.answer = [{ ...MAIN, balance: '11.00' }];
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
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

it('waits for the first answer of the bank, and for nothing else', async () => {
  await start(null);
  expect(await screen.findByRole('progressbar')).toHaveAccessibleName('Loading your accounts');
});

it('offers to try again when this phone cannot be read', async () => {
  await start([MAIN], { isBroken: true });
  expect(await screen.findByText('Something went wrong. Try again.')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
});

it('does not call a person without accounts a failure, and can be pulled down', async () => {
  const { bank } = await start([]);
  expect(await screen.findByText('No accounts')).toBeOnTheScreen();
  bank.answer = OFFLINE;
  await pullDown('state');
  expect(await screen.findByTestId('old-data')).toHaveTextContent(/could not be reached/);
  expect(screen.getByText('No accounts')).toBeOnTheScreen();
  bank.answer = [MAIN];
  await pullDown('state');
  expect(await screen.findByTestId('account-a')).toBeOnTheScreen();
});

it('gives no total when an account could not be read', async () => {
  await start([MAIN, { ...MAIN, id: 'b', currency: 'XAU' }]);
  expect(await screen.findByTestId('total')).toHaveTextContent(/There is no total/);
  expect(screen.getByTestId('account-a')).toBeOnTheScreen();
});

it('speaks Arabic', async () => {
  await start([MAIN], { language: 'ar' });
  expect(await screen.findByText('حساب جارٍ')).toBeOnTheScreen();
  expect(screen.getByText('الإجمالي')).toBeOnTheScreen();
});
