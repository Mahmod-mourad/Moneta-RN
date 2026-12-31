/** The mark on the transfer tab, from a saved transfer to the native tab bar. */
import { fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

const price = { text: '25.00', currency: 'EUR' };
const mockSaved = {
  v: 1,
  personId: 'u1',
  sentAt: new Date().toISOString(),
  idempotencyKey: '00000000-0000-4000-8000-000000000001',
  approval: { keyId: 'key_1', signature: 'c2lnbmF0dXJl' },
  draft: {
    fromAccountId: 'a1',
    amountText: '25.00',
    currency: 'EUR',
    recipientName: 'Sam Weber',
    ibanText: 'DE84370400440000000003',
    reference: '',
  },
  quote: {
    id: 'qt_1',
    fromAccountId: 'a1',
    amount: price,
    rate: null,
    fee: { text: '0.00', currency: 'EUR' },
    debit: price,
    expiresAt: new Date().toISOString(),
  },
};
const mockBank = { isDown: true };
const mockFound = {
  id: 'trf_1',
  status: 'completed',
  amount: '25.00',
  currency: 'EUR',
  debitAmount: '25.00',
  debitCurrency: 'EUR',
  fee: '0.00',
  recipient: { name: 'Sam Weber', iban: 'DE84370400440000000003' },
  reference: '',
  createdAt: '2026-12-31T10:00:00Z',
};

jest.mock('./platform-ports', () => ({
  createPlatformPorts: () => {
    const { createTestPorts } = jest.requireActual<typeof import('./test-ports')>('./test-ports');
    const { ports } = createTestPorts({ sentTransfer: JSON.stringify(mockSaved) });
    const fetch = (url: string) =>
      new URL(url).pathname === '/transfers' && !mockBank.isDown
        ? Promise.resolve({
            status: 200,
            headers: { get: () => null },
            text: () => Promise.resolve(JSON.stringify({ items: [mockFound] })),
          })
        : ports.bank.fetch(url);
    return { ...ports, bank: { ...ports.bank, fetch } };
  },
}));

/** What the native views of the tab bar are told to show as a mark, one entry for each tab. */
function marksIn(node: unknown): unknown[] {
  if (Array.isArray(node)) return node.flatMap(marksIn);
  if (node === null || typeof node !== 'object') return [];
  const { props, children } = node as { props?: { badgeValue?: unknown }; children?: unknown };
  return [props?.badgeValue, ...marksIn(children)].filter((mark) => mark !== undefined);
}

it('marks the transfer tab until the bank said what became of the transfer', async () => {
  await renderRouter('src/app', { initialUrl: '/transfer' });
  const check = await screen.findByTestId('transfer-check');
  expect(marksIn(screen.toJSON())).toEqual(['1']);
  // And with words for a screen reader, on iOS and on Android.
  expect(JSON.stringify(screen.toJSON())).toContain('Transfer, one has no answer yet');
  mockBank.isDown = false;
  await fireEvent.press(check);
  expect(await screen.findByTestId('transfer-completed')).toBeOnTheScreen();
  expect(marksIn(screen.toJSON())).toEqual([]);
  expect(JSON.stringify(screen.toJSON())).not.toContain('one has no answer yet');
}, 120_000);
