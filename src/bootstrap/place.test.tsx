/** Where a person is after the app was locked, or after somebody else signed in. */
import { act, fireEvent } from '@testing-library/react-native';
import { router, usePathname } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { App } from './App';
import { createAppDependencies } from './create-app-dependencies';
import { SettingsStack, startsAtIndex } from './tab-stacks';
import { createTestSecrets, SAVED_SESSION, testOwner } from './test-person';
import { createTestPorts } from './test-ports';

const drawnAt = jest.fn();

/** All tabs are drawn, so this one knows which of them is open in each picture. */
function Home() {
  drawnAt(usePathname());
  return <Text>Home here</Text>;
}

/** The router's own `screen` has it, its type does not say so. */
const place = () => (screen as unknown as { getPathname: () => string }).getPathname();

async function start() {
  const phone = { time: 0, away: [] as (() => void)[], back: [] as (() => void)[] };
  const answering = { isOwner: true };
  const dependencies = createAppDependencies({
    ...createTestPorts().ports,
    secrets: createTestSecrets({ ...SAVED_SESSION, 'app-lock': 'on' }),
    owner: {
      ...testOwner,
      authenticate: () =>
        Promise.resolve(
          answering.isOwner ? { success: true } : { success: false, error: 'user_cancel' },
        ),
    },
    elapsedMs: () => phone.time,
    onBackground: (listener) => void phone.away.push(listener),
    onForeground: (listener) => void phone.back.push(listener),
  });
  await renderRouter({
    _layout: () => <App dependencies={dependencies} />,
    '(home)/index': Home,
    'transactions/index': () => <Text>Transactions here</Text>,
    'transfer/index': () => null,
    'settings/_layout': { default: SettingsStack, unstable_settings: startsAtIndex },
    'settings/index': () => <Text>Settings here</Text>,
    'settings/gallery': () => <Text>Gallery here</Text>,
  });
  await screen.findByText('Home here');
  const leaveFor = (ms: number) =>
    act(async () => {
      phone.away.forEach((tell) => {
        tell();
      });
      phone.time += ms;
      phone.back.forEach((tell) => {
        tell();
      });
      await Promise.resolve();
    });
  return { answering, dependencies, leaveFor };
}

const go = (href: '/transactions' | '/settings' | '/settings/gallery') =>
  act(() => {
    router.navigate(href);
  });

it('is the same after unlocking', async () => {
  const { leaveFor } = await start();
  await go('/transactions');
  await leaveFor(31_000);
  await screen.findByText('Transactions here');
  expect(place()).toBe('/transactions');
});

it('is the same screen inside a tab, with the way back to the first one', async () => {
  const { leaveFor } = await start();
  await go('/settings');
  await go('/settings/gallery');
  await leaveFor(31_000);
  await screen.findByText('Gallery here');
  expect(place()).toBe('/settings/gallery');
  await act(() => {
    router.back();
  });
  expect(place()).toBe('/settings');
});

it('is the same from the first picture on, so Home does not flash', async () => {
  const { leaveFor } = await start();
  await go('/transactions');
  drawnAt.mockClear();
  await leaveFor(31_000);
  await screen.findByText('Transactions here');
  expect(new Set(drawnAt.mock.calls.flat())).toEqual(new Set(['/transactions']));
});

it('is the one of a link that was opened while the app was locked', async () => {
  const { answering, dependencies, leaveFor } = await start();
  await go('/transactions');
  answering.isOwner = false;
  await leaveFor(31_000);
  await screen.findByTestId('screen-lock');
  await go('/settings');
  answering.isOwner = true;
  await act(() => dependencies.auth.lock.unlock('Unlock'));
  await screen.findByText('Settings here');
  expect(place()).toBe('/settings');
});

it("is nobody's concern when Android closes the whole app", async () => {
  const failed = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  await start();
  await go('/transactions');
  await screen.unmount();
  expect(failed).not.toHaveBeenCalled();
});

it.each([
  ['with the app open', 0],
  ['with the app locked', 31_000],
])('is Home for the next person after a sign-out %s', async (_, ms) => {
  const { answering, dependencies, leaveFor } = await start();
  await go('/transactions');
  answering.isOwner = false;
  await leaveFor(ms);
  await act(async () => {
    await dependencies.auth.session.logOut();
  });
  await fireEvent.changeText(screen.getByLabelText('Email'), 'demo@moneta.test');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'moneta-demo-pass');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByText('Home here');
  expect(place()).toBe('/');
});
