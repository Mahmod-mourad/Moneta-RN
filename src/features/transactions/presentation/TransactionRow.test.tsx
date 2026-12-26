/** How a row arranges itself. Jest measures nothing, so these tests read what Yoga is told. */
import { render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { Dimensions } from 'react-native';

import { Money } from '@/core/money';
import { createI18n } from '@/i18n/create-i18n';

import { TransactionRow } from './TransactionRow';

const transaction = {
  id: 'one',
  accountId: 'a',
  bookedAt: new Date(2026, 0, 1),
  description: '',
  merchant: 'Test shop',
  category: 'dining',
  amount: Money.of(-18305222n, 'EUR'),
};

async function atTextScale(fontScale: number) {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 402, height: 874, scale: 3, fontScale });
  await render(
    <I18nextProvider i18n={createI18n('en')}>
      <TransactionRow
        transaction={transaction}
        accountName="Main"
        withDay={false}
        isFirst
        isLast
        onOpen={jest.fn()}
      />
    </I18nextProvider>,
  );
  return screen.getByTestId('transaction-one');
}

afterEach(() => {
  jest.restoreAllMocks();
});

it('has the name beside the amount at the usual text sizes', async () => {
  expect(await atTextScale(1.353)).toHaveStyle({ flexDirection: 'row' });
});

// iOS starts its accessibility sizes at 1.786, Android goes up to 2. Beside an amount that is
// wider than half of the row, the name was one letter wide.
it.each([1.786, 2, 3.571])('has the amount under the name at text size %s', async (scale) => {
  const row = await atTextScale(scale);
  expect(row).toHaveStyle({ flexDirection: 'column', alignItems: 'flex-start' });
  // A part of the row's width is a height in a column.
  expect(screen.getByText('Test shop').parent).not.toHaveStyle({ flexBasis: '50%' });
});
