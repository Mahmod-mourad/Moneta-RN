/** The filter and the list behind it, on real SQLite, with a bank that pages. */
import { fireEvent, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { pullDown } from '@/design-system/test-pull';

import { isGone, OFFLINE, pause, row, show, type Start, type } from '../test-screens';
import { FilterScreen } from './FilterScreen';
import { TransactionsScreen } from './TransactionsScreen';

const start = (options: Start) =>
  show(
    <>
      <TransactionsScreen onOpen={jest.fn()} onFilter={jest.fn()} />
      <FilterScreen onDone={jest.fn()} />
    </>,
    options,
  );
const press = (testID: string) => fireEvent.press(screen.getByTestId(testID));
const clear = async () => {
  const [first] = await screen.findAllByRole('button', { name: 'Clear filter' });
  if (first) await fireEvent.press(first);
};

type Query = Parameters<NonNullable<Start['failsFor']>>[0];
/** The history asks for larger pages than the feed. */
const history = ({ limit }: Query) => limit === '100';
/** The feed gets no older page here, so the rows can only come from the history. */
const olderFeed = ({ cursor, limit }: Query) => cursor !== undefined && limit === '50';

/** Nine rows on three pages. The rent is on the last one. */
const LONG: Start = {
  rows: {
    a: [9, 8, 7, 6, 5, 4, 3, 2, 1].map((at) => (at === 1 ? { at, category: 'Rent' } : { at })),
  },
  error: OFFLINE,
  failsFor: olderFeed,
};

it('loads the history that the answer needs, and can be cleared from an empty list', async () => {
  const { bank } = await start(LONG);
  await row('a-009');
  await press('filter-category-Rent');
  await isGone('a-009');
  expect(await row('a-001')).toBeOnTheScreen();
  expect(bank.requests.filter(history).length).toBeGreaterThan(0);
  await press('filter-category-Rent');
  await press('filter-category-Travel');
  expect(await screen.findByText('No match')).toBeOnTheScreen();
  await clear();
  expect(await row('a-009')).toBeOnTheScreen();
});

it('does not say "No match" while older rows are on their way', async () => {
  const { bank } = await start(LONG);
  await row('a-009');
  bank.holds = history;
  await press('filter-category-Travel');
  await isGone('a-009');
  expect(await screen.findByText(/Loading older transactions/)).toBeOnTheScreen();
  expect(screen.queryByText('No match')).toBeNull();
});

it('says next to "No match" that older rows could not be loaded, and tries again', async () => {
  const { bank } = await start(LONG);
  await row('a-009');
  bank.failsFor = (query) => olderFeed(query) || history(query);
  await press('filter-category-Rent');
  expect(await screen.findByText('No match')).toBeOnTheScreen();
  expect(screen.getByText(/some may be missing here/)).toBeOnTheScreen();
  bank.failsFor = olderFeed;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await row('a-001')).toBeOnTheScreen();
});

it('shows what came before the history failed', async () => {
  const { bank } = await start(LONG);
  await row('a-009');
  bank.rows = {
    a: [9, 8, 7, 6, 5, 4, 3, 2, 1].map((at) => ({ at, category: at === 6 ? 'Rent' : 'Dining' })),
  };
  let pages = 0;
  bank.failsFor = (query) => olderFeed(query) || (history(query) && ++pages > 1);
  await press('filter-category-Rent');
  expect(await screen.findByText(/some may be missing here/)).toBeOnTheScreen();
  expect(await row('a-006')).toBeOnTheScreen();
});

it('does not say "No match" about an account that never answered', async () => {
  const { bank } = await start({ rows: { a: [{ at: 1 }] } });
  await row('a-001');
  bank.rows = { a: [{ at: 1 }], b: [{ at: 2 }] };
  Object.assign(bank, { error: OFFLINE, failsFor: (query: object) => 'account' in query });
  await pullDown('transaction-list');
  await screen.findByTestId('old-data');
  await fireEvent.press(await screen.findByTestId('filter-account-b'));
  expect(await screen.findByText('Could not load')).toBeOnTheScreen();
  bank.error = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await row('b-002')).toBeOnTheScreen();
});

it('says "No match" about an account that did answer, although another never did', async () => {
  const { bank } = await start({ rows: { a: [{ at: 1 }] } });
  await row('a-001');
  bank.rows = { ...bank.rows, b: [{ at: 2 }] };
  Object.assign(bank, { error: OFFLINE, failsFor: (query: object) => 'account' in query });
  await pullDown('transaction-list');
  await screen.findByTestId('old-data');
  await press('filter-account-a');
  await press('filter-category-Rent');
  expect(await screen.findByText('No match')).toBeOnTheScreen();
});

it('does not speak of an account that cannot be read in the list of another one', async () => {
  await start({ rows: { a: [{ at: 1 }], b: [] }, isComplete: false });
  await row('a-001');
  const words = /One of your accounts could not be read/;
  expect(screen.getByText(words)).toBeOnTheScreen();
  await press('filter-account-a');
  expect(await row('a-001')).toBeOnTheScreen();
  expect(screen.queryByText(words)).toBeNull();
});

it('loads no history for a filter during a search, but does so when the search ends', async () => {
  const { bank } = await start(LONG);
  await row('a-009');
  await type('Shop');
  await pause();
  await press('filter-category-Rent');
  expect(await screen.findByText('Nothing found')).toBeOnTheScreen();
  expect(bank.requests.filter(history)).toHaveLength(0);
  await type('');
  expect(await row('a-001')).toBeOnTheScreen();
});

it('compares amounts only inside one account', async () => {
  const amounts = [
    { at: 2, amount: '-5.00' },
    { at: 1, amount: '-9.00' },
  ];
  await start({ rows: { a: amounts, b: [] } });
  await row('a-002');
  expect(screen.queryByLabelText('From amount')).toBeNull();
  expect(screen.queryByTestId('filter-sort-largest')).toBeNull();
  await press('filter-account-a');
  await fireEvent.changeText(screen.getByLabelText('From amount'), '٦,5');
  await isGone('a-002');
  expect(await row('a-001')).toHaveTextContent(/-€9\.00/);
  await fireEvent.changeText(screen.getByLabelText('From amount'), 'x');
  expect(screen.getByText('Enter an amount like 12.50.')).toBeOnTheScreen();
  expect(await row('a-002')).toBeOnTheScreen();
});

it('has the day in each row when the days are mixed, and not the one account they all have', async () => {
  const amounts = [
    { at: 2, amount: '-5.00' },
    { at: 1, amount: '-9.00' },
  ];
  await start({ rows: { a: amounts } });
  await row('a-002');
  await press('filter-account-a');
  await press('filter-sort-largest');
  expect(await screen.findAllByText(/^Dining · [^·]*2026$/)).toHaveLength(2);
});

it.each([
  ['ios', 1],
  ['android', 0],
] as const)('has a button to close it only where nothing else does, on %s', async (os, count) => {
  const platform = jest.replaceProperty(Platform, 'OS', os);
  const onDone = jest.fn();
  await show(<FilterScreen onDone={onDone} />, { rows: {} });
  expect(screen.queryAllByTestId('filter-done')).toHaveLength(count);
  // The header does not grow with the text, so a larger word would be cut.
  if (count === 1) {
    expect(screen.getByText('Done')).toHaveProp('maxFontSizeMultiplier', 1.353);
  }
  platform.restore();
});
