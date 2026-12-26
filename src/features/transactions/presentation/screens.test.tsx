/** The screens on real SQLite, with a bank that pages. */
import { ApiError } from '@moneta/networking';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';

import { createI18n } from '@/i18n/create-i18n';

import { createTestFeed, type TestRow } from '../data/test-bank';
import { createTransactionsService } from '../service/transactions-service';
import { FilterProvider } from './filter-context';
import { FilterScreen } from './FilterScreen';
import { TransactionScreen } from './TransactionScreen';
import { TransactionsProvider } from './transactions-context';
import { TransactionsScreen } from './TransactionsScreen';
import { PAUSE } from './use-search';

interface HeaderOptions {
  headerSearchBarOptions?: { onChangeText: (event: object) => void };
}
/** The header belongs to the navigator, which is not here. The search field is used through it. */
const mockHeader: { options: HeaderOptions } = { options: {} };
jest.mock('expo-router', () => ({
  ...jest.requireActual<object>('expo-router'),
  Stack: {
    Screen: ({ options }: { options: HeaderOptions }) => {
      if (options.headerSearchBarOptions) mockHeader.options = options;
      return null;
    },
  },
}));

const ACCOUNTS = [
  { id: 'a', name: 'Main', currency: 'EUR' },
  { id: 'b', name: 'Dollars', currency: 'USD' },
] as const;

async function start(
  rows: Record<string, readonly TestRow[]>,
  error: ApiError | null = null,
  failsFor: (query: { cursor?: string | undefined; limit?: string | undefined }) => boolean = () =>
    true,
) {
  const feed = createTestFeed();
  feed.bank.failsFor = failsFor;
  feed.bank.rows = rows;
  feed.bank.error = error;
  const accounts = () => Promise.resolve(ACCOUNTS.filter(({ id }) => id in rows));
  const service = createTransactionsService(feed.repository, { list: accounts, refresh: accounts });
  const queries = new QueryClient({
    // Kept for good, because the timers that throw them away keep Jest running.
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  const onOpen = jest.fn();
  await render(
    <I18nextProvider i18n={createI18n('en')}>
      <QueryClientProvider client={queries}>
        <TransactionsProvider transactions={service}>
          <FilterProvider>
            <TransactionsScreen onOpen={onOpen} onFilter={jest.fn()} />
            <FilterScreen onDone={jest.fn()} />
            <TransactionScreen id="a-002" />
          </FilterProvider>
        </TransactionsProvider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return { ...feed, queries, onOpen };
}

const OFFLINE = new ApiError({ kind: 'offline' });
const row = (id: string) => screen.findByTestId(`transaction-${id}`);

const isGone = (id: string) =>
  waitFor(() => {
    expect(screen.queryByTestId(`transaction-${id}`)).toBeNull();
  });

/** Types one letter after another, faster than the pause. */
async function type(...texts: string[]) {
  for (const text of texts) {
    await act(() => {
      mockHeader.options.headerSearchBarOptions?.onChangeText({ nativeEvent: { text } });
    });
  }
}
const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, PAUSE + 50)));

describe('the list', () => {
  it('has the rows of all accounts under their day, and opens one by its id', async () => {
    const { onOpen } = await start({
      a: [{ at: 2, merchant: 'Bakery', amount: '-2.40' }],
      b: [{ at: 1, merchant: 'Client', amount: '50.00', currency: 'USD', category: 'Income' }],
    });
    expect(await row('a-002')).toHaveTextContent('BakeryDining · Main-€2.40');
    expect(await row('b-001')).toHaveTextContent('ClientIncome · Dollars+$50.00');
    await fireEvent.press(await row('a-002'));
    expect(onOpen).toHaveBeenCalledWith('a-002');
  });

  it('keeps what is saved when the bank cannot be reached, and says how old it is', async () => {
    const { bank, queries } = await start({ a: [{ at: 1 }] });
    await row('a-001');
    bank.error = OFFLINE;
    await act(() => queries.invalidateQueries());
    expect(await screen.findByTestId('old-data')).toHaveTextContent(/Last update: /);
    expect(await row('a-001')).toBeOnTheScreen();
  });

  it('offers to try again when there is nothing saved', async () => {
    const { bank } = await start({ a: [{ at: 1 }] }, OFFLINE);
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByText('No transactions')).toBeNull();
    bank.error = null;
    await fireEvent.press(retry);
    expect(await row('a-001')).toBeOnTheScreen();
  });

  it('says that there is nothing only after the bank said so', async () => {
    const { bank } = await start({ a: [] });
    expect(await screen.findByText('No transactions')).toBeOnTheScreen();
    expect(bank.requests).toHaveLength(1);
  });

  it('says when a row could not be read', async () => {
    await start({ a: [{ at: 2 }, { at: 1, amount: 'oops' }] });
    expect(await screen.findByText(/Some transactions could not be read/)).toBeOnTheScreen();
  });

  it('loads older rows near the end, and after a failure only when it is asked to', async () => {
    const times = [6, 5, 4, 3, 2, 1].map((at) => ({ at }));
    const { bank } = await start({ a: times }, OFFLINE, ({ cursor }) => cursor !== undefined);
    // The mocked list is taller than three rows, so its end is near at once.
    expect(await screen.findByText('Older transactions could not be loaded.')).toBeOnTheScreen();
    await pause();
    expect(bank.requests.filter(({ cursor }) => cursor !== undefined)).toHaveLength(1);
    bank.error = null;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await row('a-001')).toBeOnTheScreen();
  });
});

describe('a search', () => {
  const ROWS = {
    a: [
      { at: 2, merchant: 'Cafe' },
      { at: 1, merchant: 'Car' },
    ],
  };
  const asked = (requests: { q?: string | undefined }[]) =>
    requests.flatMap(({ q }) => (q === undefined ? [] : [q]));

  it('asks once for fast typing, and shows what the bank found', async () => {
    const { bank } = await start(ROWS);
    await row('a-001');
    await type('C', 'Ca', 'Caf');
    await pause();
    expect(asked(bank.requests)).toEqual(['Caf']);
    await isGone('a-001');
    expect(await row('a-002')).toBeOnTheScreen();
    await type('');
    expect(await row('a-001')).toBeOnTheScreen();
  });

  it('shows the last text, although the bank answers an older one later', async () => {
    const { bank } = await start(ROWS);
    await row('a-001');
    bank.holds = ({ q }) => q !== undefined;
    await type('Ca');
    await pause();
    await type('Cafe');
    await pause();
    expect(bank.held).toBe(2);
    await act(async () => {
      bank.release(1);
      await Promise.resolve();
    });
    await screen.findByTestId('transaction-a-002');
    await act(async () => {
      bank.release();
      await Promise.resolve();
    });
    await pause();
    expect(await row('a-002')).toBeOnTheScreen();
    expect(screen.queryByTestId('transaction-a-001')).toBeNull();
  });

  it('looks on this phone without a connection, and says so', async () => {
    const { bank } = await start(ROWS);
    await row('a-001');
    bank.error = OFFLINE;
    await type('caf');
    await pause();
    expect(await screen.findByText(/only the transactions on this phone/)).toBeOnTheScreen();
    expect(await row('a-002')).toBeOnTheScreen();
    expect(screen.queryByTestId('transaction-a-001')).toBeNull();
  });

  it('says what was looked for when nothing is found', async () => {
    await start(ROWS);
    await row('a-001');
    await type('zebra');
    await pause();
    expect(await screen.findByText('No transaction matches “zebra”.')).toBeOnTheScreen();
  });
});

describe('the filter', () => {
  it('loads the history that the answer needs, and can be cleared from an empty list', async () => {
    const rows = [...[9, 8, 7, 6, 5, 4].map((at) => ({ at })), { at: 1, category: 'Rent' }];
    // The feed itself gets no older page, so the rows can only come from the history.
    const { bank } = await start(
      { a: rows },
      OFFLINE,
      ({ cursor, limit }) => cursor !== undefined && limit === '50',
    );
    await row('a-009');
    await fireEvent.press(screen.getByTestId('filter-category-Rent'));
    await isGone('a-009');
    expect(await row('a-001')).toBeOnTheScreen();
    expect(bank.requests.filter(({ limit }) => limit === '100').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('filter-category-Rent'));
    await fireEvent.press(screen.getByTestId('filter-category-Travel'));
    await fireEvent.press(await screen.findByTestId('filter-clear'));
    expect(await row('a-009')).toBeOnTheScreen();
  });

  it('compares amounts only inside one account', async () => {
    await start({
      a: [
        { at: 2, amount: '-5.00' },
        { at: 1, amount: '-9.00' },
      ],
      b: [],
    });
    await row('a-002');
    expect(screen.queryByTestId('minimum')).toBeNull();
    expect(screen.queryByTestId('filter-sort-largest')).toBeNull();
    await fireEvent.press(screen.getByTestId('filter-account-a'));
    await fireEvent.changeText(screen.getByLabelText('From amount'), '٦,5');
    expect(await row('a-001')).toHaveTextContent(/-€9\.00/);
    expect(screen.queryByTestId('transaction-a-002')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('From amount'), 'x');
    expect(screen.getByText('Enter an amount like 12.50.')).toBeOnTheScreen();
    expect(await row('a-002')).toBeOnTheScreen();
  });
});

it('shows every detail of a row that is on this phone', async () => {
  const { queries } = await start({ a: [{ at: 2, merchant: 'Bakery', amount: '-2.40' }] });
  await row('a-002');
  await act(() => queries.invalidateQueries());
  expect(await screen.findByText('Card payment')).toBeOnTheScreen();
  expect(screen.getByTestId('screen-transaction')).toHaveTextContent(/-€2\.40Bakery.*Main.*a-002/);
});
