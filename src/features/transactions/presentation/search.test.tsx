/** A search, on real SQLite, with a bank that finds and pages. */
import { onlineManager, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import { listenToAnnouncements } from '@/design-system/test-announcements';
import { pullDown } from '@/design-system/test-pull';

import {
  isGone,
  OFFLINE,
  pause,
  READS,
  row,
  show,
  type Start,
  TOO_MANY,
  type,
} from '../test-screens';
import { FilterScreen } from './FilterScreen';
import { transactionsKeys } from './transactions-keys';
import { TransactionsScreen } from './TransactionsScreen';

const ROWS = {
  a: [
    { at: 2, merchant: 'Cafe' },
    { at: 1, merchant: 'Car' },
  ],
};

async function start(options: Partial<Start> = {}) {
  const parts = await show(
    <>
      <TransactionsScreen onOpen={jest.fn()} onFilter={jest.fn()} />
      <FilterScreen onDone={jest.fn()} />
    </>,
    { rows: ROWS, ...options },
  );
  /** The texts that the bank was asked for. */
  const asked = () => parts.bank.requests.flatMap(({ q }) => (q === undefined ? [] : [q]));
  return { ...parts, asked };
}

const look = async (text: string) => {
  await type(text);
  await pause();
};
const NONE = 'No transaction matches “zebra”.';

afterEach(() => {
  onlineManager.setOnline(true);
});

it('asks once for fast typing, shows what the bank found, and ends when the text goes', async () => {
  const { asked } = await start();
  await row('a-001');
  await type('C', 'Ca', 'Caf');
  await pause();
  expect(asked()).toEqual(['Caf']);
  await isGone('a-001');
  expect(await row('a-002')).toBeOnTheScreen();
  await type('');
  expect(await row('a-001')).toBeOnTheScreen();
});

it('shows what was found in a list of its own, which starts at its top', async () => {
  await start();
  await row('a-001');
  // Not one that is somewhere further down, which would stay there and get other rows.
  const list = () => screen.getByTestId('transaction-list');
  const feed = list();
  await look('Cafe');
  await isGone('a-001');
  const found = list();
  expect(found === feed).toBe(false);
  await pullDown('transaction-list');
  await waitFor(() => {
    expect(screen.queryByText('Searching')).toBeNull();
  });
  expect(list() === found).toBe(true);
  await type('');
  await row('a-001');
  expect(list() === found).toBe(false);
});

it('does not ask for the old text again when somebody clears it and types on', async () => {
  const { asked } = await start();
  await row('a-001');
  await look('Cafe');
  await type('');
  // Nobody types faster than this, and by then the answer to the old text is thrown away.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  await look('C');
  await waitFor(() => {
    expect(screen.queryByText('Searching')).toBeNull();
  });
  expect(asked()).toEqual(['Cafe', 'C']);
});

it('asks for nothing when the list is pulled down before anything is looked for', async () => {
  const { asked } = await start();
  await row('a-001');
  await type('C');
  await pullDown('transaction-list');
  expect(asked()).toEqual([]);
});

it('has only what was found, and nothing of the feed under it', async () => {
  const older = 'Older transactions could not be loaded.';
  const times = [6, 5, 4, 3, 2, 1].map((at) => ({ at, merchant: at === 5 ? 'Shop' : 'Cafe' }));
  const failsFor: Start['failsFor'] = ({ cursor }) => cursor !== undefined;
  await start({ rows: { a: times }, error: OFFLINE, failsFor });
  expect(await screen.findByText(older)).toBeOnTheScreen();
  await look('Cafe');
  await isGone('a-005');
  expect(await row('a-006')).toBeOnTheScreen();
  expect(screen.queryByText(older)).toBeNull();
});

it('shows the last text, although the bank answers an older one later', async () => {
  const { bank } = await start();
  await row('a-001');
  bank.holds = ({ q }) => q !== undefined;
  await look('Ca');
  await look('Cafe');
  expect(bank.held).toBe(2);
  expect(screen.getByText('Searching')).toBeOnTheScreen();
  expect(await row('a-001')).toBeOnTheScreen();
  for (const answer of [1, 0]) {
    await act(async () => {
      bank.release(answer);
      await Promise.resolve();
    });
    await isGone('a-001');
  }
  await pause();
  expect(await row('a-002')).toBeOnTheScreen();
  expect(screen.queryByTestId('transaction-a-001')).toBeNull();
});

// A search needs neither the accounts nor the windows of the feed from this phone.
it.each([READS.windows, READS.accounts])(
  'shows what the bank found although %s could not be read',
  async (statement) => {
    const { file, queries } = await start();
    await row('a-001');
    file.failOn = statement;
    await act(async () => {
      await queries.resetQueries();
    });
    await look('Cafe');
    // First the list of the feed goes, or its row is found and then taken away.
    await isGone('a-001');
    expect(await row('a-002')).toBeOnTheScreen();
  },
);

describe('the same text asked again', () => {
  const newer = { a: [{ at: 3, merchant: 'Cafe' }, ...ROWS.a] };

  it('shows what is new, when it was typed again', async () => {
    const { bank } = await start();
    await row('a-001');
    await look('Cafe');
    await isGone('a-001');
    bank.rows = newer;
    await type('');
    await look('Cafe');
    expect(await row('a-003')).toBeOnTheScreen();
  });

  it('shows what is new, when the results are pulled down', async () => {
    const { bank, asked } = await start();
    await row('a-001');
    await look('Cafe');
    await isGone('a-001');
    bank.rows = newer;
    await pullDown('transaction-list');
    expect(await row('a-003')).toBeOnTheScreen();
    expect(asked()).toEqual(['Cafe', 'Cafe']);
  });

  it('keeps what was found when the bank refuses, and says how old it is', async () => {
    const { bank } = await start();
    await row('a-001');
    await look('Cafe');
    await isGone('a-001');
    bank.error = TOO_MANY;
    await pullDown('transaction-list');
    const notice = await screen.findByTestId('old-data');
    // The feed is from the first day of the year, the answer to this text from now.
    expect(notice).toHaveTextContent(/Too many tries.*Last update: (?!.*Jan)/);
    expect(await row('a-002')).toBeOnTheScreen();
    Object.assign(bank, { error: null, rows: newer, holds: () => true });
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('button', { name: 'Try again', busy: true });
    await act(async () => {
      bank.release();
      await Promise.resolve();
    });
    expect(await row('a-003')).toBeOnTheScreen();
    expect(screen.queryByTestId('old-data')).toBeNull();
  });

  // The bank found rows that this phone's copy of the feed does not have. Losing the connection
  // must not take them off the screen.
  it.each([
    ['pulled down', async () => pullDown('transaction-list')],
    [
      'asked for again after another tab',
      async (queries: QueryClient) =>
        act(async () => {
          await queries.resetQueries({ queryKey: transactionsKeys.search('Cafe') });
        }),
    ],
  ])('keeps what the bank found when it cannot be asked again, %s', async (_how, again) => {
    const older = { a: [6, 5, 4, 3].map((at) => ({ at })).concat({ at: 2 }) };
    const rows = { a: older.a.map((row) => ({ ...row, merchant: row.at > 3 ? 'Shop' : 'Cafe' })) };
    const failsFor: Start['failsFor'] = ({ cursor }) => cursor !== undefined;
    const { bank, queries } = await start({ rows, error: OFFLINE, failsFor });
    await row('a-006');
    await look('Cafe');
    expect(await row('a-002')).toBeOnTheScreen();
    Object.assign(bank, { failsFor: () => true });
    await again(queries);
    expect(await screen.findByTestId('old-data')).toHaveTextContent(/Last update/);
    expect(await row('a-002')).toBeOnTheScreen();
    expect(screen.queryByText(/only the transactions on this phone/)).toBeNull();
  });

  it('shows what the bank finds, when the connection comes back', async () => {
    const { bank } = await start();
    await row('a-001');
    bank.error = OFFLINE;
    await act(() => {
      onlineManager.setOnline(false);
    });
    await look('Cafe');
    expect(await screen.findByText(/only the transactions on this phone/)).toBeOnTheScreen();
    bank.error = null;
    bank.rows = newer;
    await act(() => {
      onlineManager.setOnline(true);
    });
    expect(await row('a-003')).toBeOnTheScreen();
    expect(screen.queryByText(/only the transactions on this phone/)).toBeNull();
  });
});

it('looks on this phone when the bank does not answer', async () => {
  const { bank } = await start();
  await row('a-001');
  bank.error = OFFLINE;
  await look('caf');
  await isGone('a-001');
  expect(await row('a-002')).toBeOnTheScreen();
  expect(screen.getByText(/only the transactions on this phone/)).toBeOnTheScreen();
});

it('offers to try again when the bank refuses', async () => {
  const { bank } = await start();
  await row('a-001');
  bank.error = TOO_MANY;
  await look('Cafe');
  expect(await screen.findByText('The search did not work')).toBeOnTheScreen();
  expect(screen.getByText(/Too many tries/)).toBeOnTheScreen();
  bank.error = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await row('a-002')).toBeOnTheScreen();
});

it('offers to try again when what was found cannot be read from this phone', async () => {
  const { file } = await start();
  await row('a-001');
  file.failOn = READS.rows;
  await look('Cafe');
  expect(await screen.findByText('The search did not work')).toBeOnTheScreen();
  file.failOn = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await row('a-002')).toBeOnTheScreen();
});

describe('when nothing is found', () => {
  it('says what was looked for, also aloud', async () => {
    const announced = listenToAnnouncements();
    await start();
    await row('a-001');
    await look('zebra');
    expect(await screen.findByText(NONE)).toBeOnTheScreen();
    expect(announced()).toContain(`Nothing found. ${NONE}`);
  });

  it('says that the bank was not asked', async () => {
    const { bank } = await start();
    await row('a-001');
    bank.error = OFFLINE;
    await look('zebra');
    expect(await screen.findByText(NONE)).toBeOnTheScreen();
    expect(screen.getByText(/only the transactions on this phone/)).toBeOnTheScreen();
  });

  it('says that a match could not be read', async () => {
    const { bank } = await start();
    await row('a-001');
    bank.rows = { a: [...ROWS.a, { at: 0, merchant: 'zebra', currency: 'XAU' }] };
    await look('zebra');
    expect(await screen.findByText(NONE)).toBeOnTheScreen();
    expect(screen.getByText(/Some transactions could not be read/)).toBeOnTheScreen();
  });

  it('points to the filter that hides the matches, and can clear it', async () => {
    await start();
    await row('a-001');
    await fireEvent.press(screen.getByTestId('filter-category-Rent'));
    await look('Cafe');
    expect(
      await screen.findByText('No transaction matches both “Cafe” and your filter.'),
    ).toBeOnTheScreen();
    const state = within(screen.getByTestId('state'));
    await fireEvent.press(state.getByRole('button', { name: 'Clear filter' }));
    expect(await row('a-002')).toBeOnTheScreen();
  });

  it('does not say so about the next text before it is known', async () => {
    const announced = listenToAnnouncements();
    await start();
    await row('a-001');
    await look('zebra');
    await screen.findByText(NONE);
    await look('Cafe');
    expect(await row('a-002')).toBeOnTheScreen();
    expect(screen.queryByText('Nothing found')).toBeNull();
    expect(announced().filter((words) => words.startsWith('Nothing found'))).toHaveLength(1);
  });
});
