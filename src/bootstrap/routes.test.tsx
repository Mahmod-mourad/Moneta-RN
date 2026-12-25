/** Runs the real route files of `src/app` for a person who is signed in. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

jest.mock('./platform-ports', () => ({
  createPlatformPorts: () =>
    jest.requireActual<typeof import('./test-ports')>('./test-ports').createTestPorts().ports,
}));

// The first render loads the whole app. On a busy machine that takes longer than one test may.
beforeAll(async () => {
  await renderRouter('src/app', { initialUrl: '/' });
}, 120_000);

it.each([
  ['/', 'screen-home', 'No accounts'],
  ['/transactions', 'screen-transactions', 'No transactions'],
  ['/transfer', 'screen-transfer', 'Transfers are not available'],
] as const)('shows an honest empty screen at %s', async (url, testID, title) => {
  await renderRouter('src/app', { initialUrl: url });
  expect(screen.getByTestId(testID)).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
});

it('shows Settings in its tab', async () => {
  await renderRouter('src/app', { initialUrl: '/settings' });
  expect(screen.getByTestId('screen-settings')).toBeOnTheScreen();
  expect(screen.getByText('demo@moneta.test')).toBeOnTheScreen();
});

it('keeps a tab bar with four named tabs', async () => {
  await renderRouter('src/app');
  const tabs = JSON.stringify(screen.toJSON());
  for (const name of ['Home', 'Transactions', 'Transfer', 'Settings']) {
    expect(tabs).toContain(`"title":"${name}"`);
  }
  await act(() => {
    router.navigate('/transfer');
  });
  expect(screen.getByTestId('screen-transfer')).toBeOnTheScreen();
});

it('opens the gallery from Settings in development', async () => {
  await renderRouter('src/app', { initialUrl: '/settings' });
  await fireEvent.press(screen.getByRole('button', { name: 'Design system' }));
  expect(screen.getByTestId('moneta-dev-gallery-4c1f')).toBeOnTheScreen();
});
