/** Runs the real route files of `src/app`, with the ports the app is started with. */
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

jest.mock('@modules/moneta-device', () => ({ isDeviceLockSet: () => false }));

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
});

it('keeps a tab bar with four tabs, each named for the flows', async () => {
  await renderRouter('src/app');
  const tabs = JSON.stringify(screen.toJSON());
  for (const id of ['tab-home', 'tab-transactions', 'tab-transfer', 'tab-settings']) {
    expect(tabs).toContain(id);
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
