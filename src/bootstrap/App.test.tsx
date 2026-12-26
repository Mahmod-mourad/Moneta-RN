import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { useState } from 'react';
import { Text, TextInput } from 'react-native';

import { setSwitchDirection } from '@modules/moneta-device';

import { App } from './App';
import { type AppDependencies, createAppDependencies } from './create-app-dependencies';
import { createTestSecrets, SAVED_PERSON } from './test-person';
import { createTestPorts } from './test-ports';

function Home() {
  const [draft, setDraft] = useState('');
  return <TextInput testID="draft" value={draft} onChangeText={setDraft} />;
}
const Empty = () => null;

async function open(dependencies: AppDependencies, url?: string) {
  await renderRouter(
    {
      _layout: () => <App dependencies={dependencies} />,
      '(home)/index': Home,
      'transactions/index': () => <Text>Transactions here</Text>,
      'transfer/index': Empty,
      'settings/index': Empty,
    },
    url === undefined ? {} : { initialUrl: url },
  );
}

async function start(options?: Parameters<typeof createTestPorts>[0] & { url?: string }) {
  const dependencies = createAppDependencies(createTestPorts(options).ports);
  await open(dependencies, options?.url);
  return dependencies;
}

const tree = () => JSON.stringify(screen.toJSON());

it('starts in the saved language, with the tab bar in its direction', async () => {
  await start({ saved: { 'settings.language': 'ar' } });
  expect(tree()).toContain('"layoutDirection":"rtl"');
  expect(tree()).toContain('الرئيسية');
});

it('turns to Arabic in place: the words, the views and the tab bar, and nothing typed is lost', async () => {
  const { settings } = await start();
  expect(tree()).toContain('"layoutDirection":"ltr"');
  expect(setSwitchDirection).toHaveBeenLastCalledWith(false);
  await fireEvent.changeText(screen.getByTestId('draft'), 'half a sen');

  await act(() => {
    settings.changeLanguage('ar');
  });

  expect(tree()).toContain('"layoutDirection":"rtl"');
  expect(tree()).not.toContain('"layoutDirection":"ltr"');
  expect(tree()).toContain('"direction":"rtl"');
  expect(tree()).toContain('الرئيسية');
  expect(setSwitchDirection).toHaveBeenLastCalledWith(true);
  expect(screen.getByTestId('draft')).toHaveProp('value', 'half a sen');
});

describe('a person', () => {
  const signIn = async () => {
    await fireEvent.changeText(screen.getByLabelText('Email'), 'demo@moneta.test');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'moneta-demo-pass');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  };

  it('who is not signed in sees no part of the app', async () => {
    await start({ isSignedIn: false });
    expect(await screen.findByTestId('screen-sign-in')).toBeOnTheScreen();
    expect(tree()).not.toContain('Transactions');
  });

  it('gets to the link they opened, after signing in', async () => {
    await start({ isSignedIn: false, url: '/transactions' });
    await screen.findByTestId('screen-sign-in');
    await signIn();
    expect(await screen.findByText('Transactions here')).toBeOnTheScreen();
  });

  it('sees nothing of the app any more when the server ends the session', async () => {
    const { auth, queries } = await start();
    await screen.findByTestId('draft');
    queries.setQueryData(['accounts'], ['secret']);
    await act(() => {
      auth.session.expired();
    });
    expect(screen.queryByTestId('draft')).toBeNull();
    expect(screen.getByText('Your session ended. Sign in again to continue.')).toBeOnTheScreen();
    expect(queries.getQueryData(['accounts'])).toBeUndefined();
  });

  it('gets in without a connection when this phone knows them, and the lock still asks', async () => {
    const { ports } = createTestPorts();
    const authenticate = jest.fn(() => Promise.resolve({ success: false, error: 'user_cancel' }));
    const offline = {
      ...ports,
      secrets: createTestSecrets({ ...SAVED_PERSON, 'app-lock': 'on' }),
      owner: { ...ports.owner, authenticate: authenticate as never },
      bank: { ...ports.bank, fetch: () => Promise.reject(new TypeError('Network request failed')) },
    };
    await open(createAppDependencies(offline));
    expect(await screen.findByTestId('screen-lock')).toBeOnTheScreen();
    expect(screen.queryByTestId('draft')).toBeNull();
    authenticate.mockResolvedValue({ success: true } as never);
    await fireEvent.press(screen.getByTestId('unlock'));
    expect(await screen.findByTestId('draft')).toBeOnTheScreen();
  });
});
