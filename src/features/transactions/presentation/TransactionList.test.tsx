/** What the list hands to FlashList. A flow checks what comes of it: .maestro/new-payment.yaml. */
import { FlashList, type FlashListProps } from '@shopify/flash-list';
import { render } from '@testing-library/react-native';
import { Text } from 'react-native';
import { I18nextProvider } from 'react-i18next';

import { Money } from '@/core/money';
import { createI18n } from '@/i18n/create-i18n';

import { type ListItem, withDays, withoutDays } from '../domain/day-rows';
import { TransactionList } from './TransactionList';

jest.mock('@shopify/flash-list', () => ({ FlashList: jest.fn(() => null) }));

const booked = (day: number) => ({
  id: `on-${String(day)}`,
  accountId: 'a',
  bookedAt: new Date(2026, 0, day),
  description: '',
  merchant: '',
  category: '',
  amount: Money.of(1n, 'EUR'),
});

async function firstKey(items: readonly ListItem[]) {
  const nothing = jest.fn();
  await render(
    <I18nextProvider i18n={createI18n('en')}>
      <TransactionList
        items={items}
        accounts={[]}
        notices={<Text>Old</Text>}
        footer={<Text>End</Text>}
        pull={{ refreshing: false, onRefresh: nothing }}
        onOpen={nothing}
        onNearEnd={nothing}
      />
    </I18nextProvider>,
  );
  const list = jest.mocked(FlashList).mock.lastCall?.[0] as FlashListProps<unknown>;
  return list.keyExtractor?.(list.data?.[0], 0);
}

// FlashList keeps the first item on screen in its place, so at the top of the list that must be one
// that is there before a new payment and after it.
it.each([
  ['by day', withDays],
  ['by amount', withoutDays],
])('shows a new first row to somebody who is at the top, %s', async (_order, itemsOf) => {
  const before = await firstKey(itemsOf([[booked(1)]]));
  const after = await firstKey(itemsOf([[booked(2), booked(1)]]));
  expect(before).toEqual(expect.any(String));
  expect(after).toBe(before);
});
