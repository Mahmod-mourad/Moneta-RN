/** Runs the real route files of `src/app` for a person who is signed in. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import { redirectSystemPath } from './redirect-link';

jest.mock('./platform-ports', () => ({
  createPlatformPorts: () =>
    jest.requireActual<typeof import('./test-ports')>('./test-ports').createTestPorts().ports,
}));

/** What the native views of the tab bar are told to be called. */
function titlesIn(node: unknown): unknown[] {
  if (Array.isArray(node)) return node.flatMap(titlesIn);
  if (node === null || typeof node !== 'object') return [];
  const { props, children } = node as { props?: { title?: unknown }; children?: unknown };
  return [props?.title, ...titlesIn(children)];
}

// The first render loads the whole app. On a busy machine that takes longer than one test may.
beforeAll(async () => {
  await renderRouter('src/app', { initialUrl: '/' });
}, 120_000);

it('shows the accounts first, with their total', async () => {
  await renderRouter('src/app', { initialUrl: '/' });
  expect(await screen.findByTestId('account-a1')).toHaveTextContent(/Main.*10\.50/);
  expect(screen.getByTestId('total')).toHaveTextContent(/€10\.50/);
});

it('opens the assistant from the accounts', async () => {
  await renderRouter('src/app', { initialUrl: '/' });
  await fireEvent.press(await screen.findByTestId('open-assistant'));
  expect(await screen.findByTestId('assistant-question')).toBeOnTheScreen();
  // The bank of the tests has no assistant.
  await fireEvent.press(screen.getByTestId('assistant-example-0'));
  expect(await screen.findByTestId('assistant-problem')).toHaveTextContent(/has no assistant/);
});

it('opens a transaction from the list, and the filter over it', async () => {
  await renderRouter('src/app', { initialUrl: '/transactions' });
  await fireEvent.press(await screen.findByTestId('transaction-t1'));
  expect(await screen.findByText('Card payment')).toBeOnTheScreen();
  expect(screen.getByTestId('screen-transaction')).toHaveTextContent(/-€2\.40.*Bakery/);
  await act(() => {
    router.navigate('/transactions/filter');
  });
  expect(await screen.findByTestId('filter-account-a1')).toBeOnTheScreen();
});

it('opens the notes of a transaction over it, and comes back with what was written', async () => {
  await renderRouter('src/app', { initialUrl: '/transactions' });
  await fireEvent.press(await screen.findByTestId('transaction-t1'));
  await fireEvent.press(await screen.findByTestId('edit-notes'));
  await fireEvent.changeText(await screen.findByTestId('note'), 'Bread');
  await fireEvent.press(screen.getByTestId('save-notes'));
  expect(await screen.findByTestId('shown-note')).toHaveTextContent(/Bread/);
});

it('says that a transaction from a link is not on this phone', async () => {
  await renderRouter('src/app', { initialUrl: '/transactions/nobody-knows' });
  expect(await screen.findByText('Not on this phone')).toBeOnTheScreen();
});

it.each(['monetarn://transfers/trf_1', '/transfer/trf_1'])(
  'opens one transfer above the form: %s',
  async (link) => {
    await renderRouter('src/app', { initialUrl: redirectSystemPath({ path: link }) });
    expect(await screen.findByTestId('transfer-completed')).toHaveTextContent(/Sent/);
    expect(screen.getByTestId('screen-sent-transfer')).toHaveTextContent(/€5\.00.*Sam.*trf_1/);
    await act(() => {
      router.back();
    });
    expect(await screen.findByTestId('transfer-from-a1')).toBeOnTheScreen();
  },
);

it('opens the transfer form with the account of the person, and the currencies over it', async () => {
  await renderRouter('src/app', { initialUrl: '/transfer' });
  expect(await screen.findByTestId('transfer-from-a1')).toHaveTextContent(/Main.*10\.50/);
  await fireEvent.press(screen.getByTestId('transfer-currency'));
  await fireEvent.press(await screen.findByTestId('currency-USD'));
  expect(await screen.findByTestId('transfer-currency')).toHaveTextContent('USD');
});

it('shows Settings in its tab', async () => {
  await renderRouter('src/app', { initialUrl: '/settings' });
  expect(screen.getByTestId('screen-settings')).toBeOnTheScreen();
  expect(screen.getByText('demo@moneta.test')).toBeOnTheScreen();
});

it('keeps a tab bar with four named tabs', async () => {
  await renderRouter('src/app', { initialUrl: '/transfer' });
  expect(titlesIn(screen.toJSON())).toEqual(
    expect.arrayContaining(['Home', 'Transactions', 'Transfer', 'Settings']),
  );
  await act(() => {
    router.navigate('/settings');
  });
  expect(screen.getByTestId('screen-settings')).toBeOnTheScreen();
});

it('opens the gallery from Settings in development', async () => {
  await renderRouter('src/app', { initialUrl: '/settings' });
  await fireEvent.press(screen.getByRole('button', { name: 'Design system' }));
  expect(screen.getByTestId('moneta-dev-gallery-4c1f')).toBeOnTheScreen();
});

it('opens the error reports from Settings', async () => {
  await renderRouter('src/app', { initialUrl: '/settings' });
  await fireEvent.press(await screen.findByTestId('open-reports'));
  expect(await screen.findByText('No error reports')).toBeOnTheScreen();
});
