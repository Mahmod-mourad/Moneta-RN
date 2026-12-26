/** The tabs with the real route files: what a hidden tab does, and quick taps on a row. */
import { act, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';

const mockAsked: string[] = [];

jest.mock('./platform-ports', () => ({
  createPlatformPorts: () => {
    const { createTestPorts } = jest.requireActual<typeof import('./test-ports')>('./test-ports');
    const { ports } = createTestPorts();
    const fetch = (url: string) => {
      mockAsked.push(new URL(url).pathname);
      return ports.bank.fetch(url);
    };
    return { ...ports, bank: { ...ports.bank, fetch } };
  },
}));

/** The router's own `screen` has it, its type does not say so. */
const place = () => (screen as unknown as { getPathname: () => string }).getPathname();

const PAYMENTS = '/accounts/a1/transactions';

// The first render loads the whole app. On a busy machine that takes longer than one test may.
it('asks for the transactions when their tab is opened, not when the app starts', async () => {
  await renderRouter('src/app', { initialUrl: '/' });
  await screen.findByTestId('account-a1');
  expect(mockAsked).toContain('/accounts');
  expect(mockAsked).not.toContain(PAYMENTS);
  await act(() => {
    router.navigate('/transactions');
  });
  expect(await screen.findByTestId('transaction-t1')).toBeOnTheScreen();
  expect(mockAsked).toContain(PAYMENTS);
}, 120_000);

it('opens one screen for two quick taps', async () => {
  await renderRouter('src/app', { initialUrl: '/transactions' });
  const row = await screen.findByTestId('transaction-t1');
  await fireEvent.press(row);
  await fireEvent.press(row);
  expect(place()).toBe('/transactions/t1');
  await act(() => {
    router.back();
  });
  expect(place()).toBe('/transactions');
});

it('opens one filter for two quick taps', async () => {
  await renderRouter('src/app', { initialUrl: '/transactions' });
  await screen.findByTestId('transaction-t1');
  const button = screen.getByTestId('open-filter');
  await fireEvent.press(button);
  await fireEvent.press(button);
  expect(place()).toBe('/transactions/filter');
  await act(() => {
    router.back();
  });
  expect(place()).toBe('/transactions');
});
