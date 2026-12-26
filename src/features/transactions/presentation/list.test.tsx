/** The list of all accounts, on real SQLite, with a bank that pages. */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { listenToAnnouncements } from '@/design-system/test-announcements';
import { pullDown } from '@/design-system/test-pull';

import { OFFLINE, pause, READS, row, show, type Start } from '../test-screens';
import { transactionsKeys } from './transactions-keys';
import { TransactionsScreen } from './TransactionsScreen';

const onOpen = jest.fn();
const start = (options: Start) =>
  show(<TransactionsScreen onOpen={onOpen} onFilter={jest.fn()} />, options);
const tryAgain = () => fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

it('has the rows of all accounts under their day, and opens one by its id', async () => {
  await start({
    rows: {
      a: [{ at: 2, merchant: 'Bakery', amount: '-2.40' }],
      b: [{ at: 1, merchant: 'Client', amount: '50.00', currency: 'USD', category: 'Income' }],
    },
  });
  expect(await row('a-002')).toHaveTextContent('BakeryDining · Main-€2.40');
  expect(await row('b-001')).toHaveTextContent('ClientIncome · Dollars+$50.00');
  await fireEvent.press(await row('a-002'));
  expect(onOpen).toHaveBeenCalledWith('a-002');
});

it('says in words whether money was paid or received', async () => {
  await start({
    rows: {
      a: [
        { at: 3, merchant: 'Bakery', amount: '-2.40' },
        { at: 2, merchant: 'Client', amount: '50.00' },
        { at: 1, merchant: 'Card check', amount: '0.00' },
      ],
    },
  });
  expect(await row('a-003')).toHaveAccessibleName('Bakery, paid €2.40, Dining, Main');
  expect(await row('a-002')).toHaveAccessibleName('Client, received €50.00, Dining, Main');
  expect(await row('a-001')).toHaveAccessibleName('Card check, €0.00, Dining, Main');
});

it('says so in Arabic too', async () => {
  await start({ rows: { a: [{ at: 1, merchant: 'Bakery' }] }, language: 'ar' });
  expect((await row('a-001')).props['accessibilityLabel']).toMatch(/^Bakery، مدفوع .*1\.00.*، /);
});

it('keeps what is saved when the bank cannot be reached, and says how old it is', async () => {
  const { bank } = await start({ rows: { a: [{ at: 1 }] } });
  await row('a-001');
  bank.error = OFFLINE;
  await pullDown('transaction-list');
  expect(await screen.findByTestId('old-data')).toHaveTextContent(
    /could not be reached.*Last update: /,
  );
  expect(await row('a-001')).toBeOnTheScreen();
  bank.error = null;
  await tryAgain();
  await waitFor(() => {
    expect(screen.queryByTestId('old-data')).toBeNull();
  });
});

it('shows that it tries again, with the reason still there', async () => {
  const { bank } = await start({ rows: { a: [{ at: 1 }] } });
  await row('a-001');
  bank.error = OFFLINE;
  await pullDown('transaction-list');
  await screen.findByTestId('old-data');
  bank.error = null;
  bank.holds = () => true;
  await tryAgain();
  expect(screen.getByTestId('old-data')).toHaveTextContent(/could not be reached/);
  expect(await screen.findByRole('button', { name: 'Try again', busy: true })).toBeOnTheScreen();
});

it('offers to try again when there is nothing saved', async () => {
  const { bank } = await start({ rows: { a: [{ at: 1 }] }, error: OFFLINE });
  await screen.findByRole('button', { name: 'Try again' });
  expect(screen.queryByText('No transactions')).toBeNull();
  bank.error = null;
  await tryAgain();
  expect(await row('a-001')).toBeOnTheScreen();
});

describe.each(Object.entries(READS))('when this phone cannot read the %s', (_name, statement) => {
  const readAgain = { queryKey: transactionsKeys.saved };

  it('offers to try again, instead of saying that there is nothing', async () => {
    const { file, queries } = await start({ rows: { a: [] } });
    await screen.findByText('No transactions');
    file.failOn = statement;
    await act(() => queries.invalidateQueries(readAgain));
    expect(await screen.findByText('Could not load')).toBeOnTheScreen();
    file.failOn = null;
    await tryAgain();
    expect(await screen.findByText('No transactions')).toBeOnTheScreen();
  });

  it('keeps the rows on screen, and says that they are old', async () => {
    const { file, queries } = await start({ rows: { a: [{ at: 1 }] } });
    await row('a-001');
    file.failOn = statement;
    await act(() => queries.invalidateQueries(readAgain));
    expect(await screen.findByTestId('old-data')).toHaveTextContent(/^Something went wrong/);
    expect(await row('a-001')).toBeOnTheScreen();
  });
});

it.each([
  ['with an account', { a: [] }],
  ['without one', {}],
])('says that there is nothing only after the bank said so, %s', async (_name, rows) => {
  const { bank } = await start({ rows });
  expect(await screen.findByText('No transactions')).toBeOnTheScreen();
  expect(bank.requests).toHaveLength(Object.keys(rows).length);
});

it('can be pulled down although it is empty', async () => {
  const { bank } = await start({ rows: { a: [] } });
  await screen.findByText('No transactions');
  bank.set('a', [1]);
  await pullDown('state');
  expect(await row('a-001')).toBeOnTheScreen();
});

it('says when a row could not be read, also when there is no other', async () => {
  const { bank } = await start({ rows: { a: [{ at: 1, amount: 'oops' }] } });
  const words = /Some transactions could not be read/;
  expect(await screen.findByText(words)).toBeOnTheScreen();
  expect(screen.getByText('No transactions')).toBeOnTheScreen();
  bank.rows = { a: [{ at: 2 }, { at: 1, amount: 'oops' }] };
  await pullDown('state');
  await row('a-002');
  expect(screen.getByText(words)).toBeOnTheScreen();
});

it('says when one of the accounts could not be read', async () => {
  await start({ rows: { a: [{ at: 1 }] }, isComplete: false });
  await row('a-001');
  expect(screen.getByText(/One of your accounts could not be read/)).toBeOnTheScreen();
});

describe('older rows', () => {
  const times = [6, 5, 4, 3, 2, 1].map((at) => ({ at }));

  it('are loaded near the end, and after a failure only when somebody asks', async () => {
    const { bank } = await start({
      rows: { a: times },
      error: OFFLINE,
      failsFor: ({ cursor }) => cursor !== undefined,
    });
    // The mocked list is taller than three rows, so its end is near at once.
    expect(await screen.findByText('Older transactions could not be loaded.')).toBeOnTheScreen();
    await pause();
    expect(bank.requests.filter(({ cursor }) => cursor !== undefined)).toHaveLength(1);
    bank.error = null;
    await tryAgain();
    expect(await row('a-001')).toBeOnTheScreen();
  });

  it('come although a whole page is of one moment, so that nothing of it can be shown yet', async () => {
    const announced = listenToAnnouncements();
    const sameMoment = ['s', 'r', 'q', 'p'].map((id) => ({ at: 5, id }));
    await start({ rows: { a: [...sameMoment, { at: 1 }] } });
    for (const id of ['s', 'r', 'q', 'p', 'a-001']) expect(await row(id)).toBeOnTheScreen();
    // Until then the list is not called empty.
    expect(announced().join()).not.toContain('No transactions');
  });
});
