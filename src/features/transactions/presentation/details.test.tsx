/** One transaction, read from this phone by its id. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { listenToAnnouncements } from '@/design-system/test-announcements';

import { row, show } from '../test-screens';
import { TransactionScreen } from './TransactionScreen';
import { TransactionsScreen } from './TransactionsScreen';

const BAKERY = { rows: { a: [{ at: 2, merchant: 'Bakery', amount: '-2.40' }] } };

const both = (
  <>
    <TransactionsScreen onOpen={jest.fn()} onFilter={jest.fn()} />
    <TransactionScreen id="a-002" onEdit={jest.fn()} />
  </>
);

it('shows every detail, and says in words that money was paid', async () => {
  await show(both, BAKERY);
  await row('a-002');
  expect(await screen.findByText('Card payment')).toBeOnTheScreen();
  expect(screen.getByTestId('screen-transaction')).toHaveTextContent(/-€2\.40Bakery.*Main.*a-002/);
  expect(screen.getByLabelText('Bakery, paid €2.40')).toBeOnTheScreen();
});

it('says nothing before this phone was read', async () => {
  const announced = listenToAnnouncements();
  function Tab() {
    const [id, setId] = useState<string | null>(null);
    if (id !== null) return <TransactionScreen id={id} onEdit={jest.fn()} />;
    return <TransactionsScreen onOpen={setId} onFilter={jest.fn()} />;
  }
  await show(<Tab />, BAKERY);
  await fireEvent.press(await row('a-002'));
  expect(await screen.findByText('Card payment')).toBeOnTheScreen();
  expect(announced()).toEqual([]);
});

it('says that a transaction is not on this phone', async () => {
  await show(<TransactionScreen id="a-777" onEdit={jest.fn()} />, BAKERY);
  expect(await screen.findByText('Not on this phone')).toBeOnTheScreen();
});

it('does not say so when this phone could not be read', async () => {
  const { file, queries } = await show(<TransactionScreen id="a-777" onEdit={jest.fn()} />, BAKERY);
  await screen.findByText('Not on this phone');
  file.failOn = 'SELECT';
  await act(() => queries.resetQueries());
  expect(await screen.findByText('Could not load')).toBeOnTheScreen();
  file.failOn = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Not on this phone')).toBeOnTheScreen();
});
