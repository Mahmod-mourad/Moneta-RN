/** The sheet of the phone comes up over the review and over nothing else. With the real tabs. */
import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

import { sign } from '@modules/moneta-signer';

const mockBank = { answerKey: () => {}, isSlow: false, transfers: 0 };
const mockQuote = {
  id: 'qt_1',
  fromAccountId: 'a1',
  amount: '25.00',
  currency: 'EUR',
  debitAmount: '25.00',
  debitCurrency: 'EUR',
  fee: '0.00',
  rate: null,
  expiresAt: '2099-01-01T00:00:00Z',
};

jest.mock('./platform-ports', () => ({
  createPlatformPorts: () => {
    const { createTestPorts } = jest.requireActual<typeof import('./test-ports')>('./test-ports');
    const { ports } = createTestPorts();
    const says = (status: number, body: object) => ({
      status,
      headers: { get: () => null },
      text: () => Promise.resolve(JSON.stringify(body)),
    });
    const fetch = async (url: string, init: { method: string }) => {
      const { pathname } = new URL(url);
      if (pathname === '/transfer-quotes') return says(201, mockQuote);
      if (pathname === '/signing-keys') {
        if (mockBank.isSlow) await new Promise<void>((done) => (mockBank.answerKey = done));
        return says(200, { id: 'key_1' });
      }
      if (pathname === '/transfers' && init.method === 'POST') {
        mockBank.transfers += 1;
        return says(500, {});
      }
      return ports.bank.fetch(url);
    };
    const newId = () => '00000000-0000-4000-8000-000000000001';
    return { ...ports, bank: { ...ports.bank, fetch, newId } };
  },
}));

// The router of the test brings fake timers.
const wait = () => act(() => jest.advanceTimersByTimeAsync(50));
const press = async (id: string) => fireEvent.press(await screen.findByTestId(id));
const type = async (id: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(id), text);

it('asks for no finger over another tab, and works again back at the review', async () => {
  await renderRouter('src/app', { initialUrl: '/transfer' });
  await type('transfer-name', 'Sam Weber');
  await type('transfer-iban', 'DE84370400440000000003');
  await type('transfer-amount', '25.00');
  await press('transfer-continue');
  await screen.findByTestId('transfer-confirm');
  await wait();

  mockBank.isSlow = true;
  await press('transfer-confirm');
  await wait();
  await act(() => {
    router.navigate('/settings');
  });
  mockBank.isSlow = false;
  mockBank.answerKey();
  await wait();
  expect([jest.mocked(sign).mock.calls.length, mockBank.transfers]).toEqual([0, 0]);

  await act(() => {
    router.navigate('/transfer');
  });
  expect(await screen.findByTestId('transfer-notice-notApproved')).toBeOnTheScreen();
  await press('transfer-confirm');
  await wait();
  expect([jest.mocked(sign).mock.calls.length, mockBank.transfers]).toEqual([1, 1]);
}, 120_000);
