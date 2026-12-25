import { renderRouter } from 'expo-router/testing-library';
import { act, screen } from '@testing-library/react-native';

import { App, RESTART_TIMEOUT_MS } from './App';
import { createAppDependencies } from './create-app-dependencies';
import { HomeRoute } from './screens/HomeRoute';
import { createTestPorts } from './test-ports';

async function start(options?: Parameters<typeof createTestPorts>[0]) {
  const dependencies = createAppDependencies(createTestPorts(options).ports);
  const Root = () => <App dependencies={dependencies} />;
  await renderRouter({ _layout: Root, '(home)/index': HomeRoute });
  return JSON.stringify(screen.toJSON());
}

afterEach(() => {
  jest.useRealTimers();
});

it('tells the native tab bar the direction, and names the tabs in the language', async () => {
  const tree = await start({ saved: { 'settings.language': 'ar' }, rtl: true });
  expect(tree).toContain('"layoutDirection":"rtl"');
  expect(tree).toContain('الرئيسية');
});

it('tells it left to right in English', async () => {
  expect(await start()).toContain('"layoutDirection":"ltr"');
});

it('draws nothing while it waits for a restart, and gives up waiting after a while', async () => {
  jest.useFakeTimers();
  await start({ saved: { 'settings.language': 'ar' } });
  expect(screen.queryByTestId('screen-home')).not.toBeOnTheScreen();
  await act(() => {
    jest.advanceTimersByTime(RESTART_TIMEOUT_MS);
  });
  expect(screen.getByTestId('screen-home')).toBeOnTheScreen();
});
