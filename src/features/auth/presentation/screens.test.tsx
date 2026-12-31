import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Alert, Text } from 'react-native';

import { AppError } from '@/core/app-error';
import { listenToAnnouncements } from '@/design-system/test-announcements';
import { createI18n } from '@/i18n/create-i18n';

import { AppLock } from '../service/app-lock';
import { createFakeAuth, createFakePhone, demo } from '../service/fake-ports';
import { createSessionStore } from '../service/session-store';
import { AccountSection } from './AccountSection';
import { AuthProvider } from './auth-context';
import { SessionGate } from './SessionGate';

const PASSWORD = 'moneta-demo-pass';

interface Start {
  isSaved?: boolean;
  isLockOn?: boolean;
  prepare?: (
    auth: ReturnType<typeof createFakeAuth>,
    phone: ReturnType<typeof createFakePhone>,
  ) => void;
  children?: ReactNode;
}

async function start({ isSaved = false, isLockOn = false, prepare, children }: Start = {}) {
  const bank = createFakeAuth({ isSaved });
  const phone = createFakePhone({ isOn: isLockOn });
  prepare?.(bank, phone);
  const session = createSessionStore(bank.repository);
  const lock = new AppLock(phone.repository, phone.guard, phone.now);
  await render(
    <I18nextProvider i18n={createI18n('en')}>
      <AuthProvider
        auth={{
          session,
          lock,
          hasOpenTransfer: () => false,
          hasUnsentNotes: () => false,
          isDemo: false,
        }}
      >
        <SessionGate>{children ?? <Text>The app</Text>}</SessionGate>
      </AuthProvider>
    </I18nextProvider>,
  );
  return { bank, phone, session, lock };
}

/** Presses a button of the open dialog. */
const answerDialog = async (alert: jest.SpyInstance, name: string) => {
  const buttons = (alert.mock.calls.at(-1) as Parameters<typeof Alert.alert>)[2];
  await act(async () => {
    buttons?.find(({ text }) => text === name)?.onPress?.();
    await Promise.resolve();
  });
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe('signing in', () => {
  const fill = async (email: string, password: string) => {
    await fireEvent.changeText(screen.getByLabelText('Email'), email);
    await fireEvent.changeText(screen.getByLabelText('Password'), password);
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  };

  it('opens the app', async () => {
    await start();
    await fill(demo.email, PASSWORD);
    expect(screen.getByText('The app')).toBeOnTheScreen();
  });

  it('says the same mistake aloud on every try', async () => {
    const announced = listenToAnnouncements();
    await start();
    const words = 'Enter an email like name@example.com.';
    await fill('demo', PASSWORD);
    expect(announced()).toEqual([words]);
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
    expect(announced()).toEqual([words, words]);
  });

  it('says what is wrong next to the field, until the person types', async () => {
    const { bank } = await start();
    await fill('demo', PASSWORD);
    expect(screen.getByText('Enter an email like name@example.com.')).toBeOnTheScreen();
    expect(bank.asked).not.toContain('signIn');
    await fireEvent.changeText(screen.getByLabelText('Email'), 'demo@');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('clears the password only when the bank refused it', async () => {
    const { bank } = await start();
    bank.errors.signIn = new AppError('offline');
    await fill(demo.email, PASSWORD);
    expect(screen.getByRole('alert')).toHaveTextContent(/could not be reached/);
    expect(screen.getByLabelText('Password').props['value']).toBe(PASSWORD);
    bank.errors.signIn = new AppError('unauthorized');
    await fill(demo.email, PASSWORD);
    expect(screen.getByRole('alert')).toHaveTextContent('The email or password is wrong.');
    expect(screen.getByLabelText('Password').props['value']).toBe('');
    expect(screen.getByLabelText('Email').props['value']).toBe(demo.email);
  });

  it('sends once when the button and the keyboard are both pressed', async () => {
    const { bank } = await start();
    const answering = Promise.withResolvers<undefined>();
    await fireEvent.changeText(screen.getByLabelText('Email'), demo.email);
    await fireEvent.changeText(screen.getByLabelText('Password'), PASSWORD);
    bank.before = answering.promise;
    await fireEvent(screen.getByLabelText('Password'), 'submitEditing');
    await fireEvent(screen.getByLabelText('Password'), 'submitEditing');
    expect(screen.getByTestId('sign-in-submit')).toBeBusy();
    await act(async () => {
      answering.resolve(undefined);
      await answering.promise;
    });
    expect(bank.asked.filter((name) => name === 'signIn')).toHaveLength(1);
  });

  it('hides the password and lets the phone fill both fields', async () => {
    await start();
    expect(screen.getByLabelText('Password').props).toMatchObject({
      secureTextEntry: true,
      autoComplete: 'current-password',
    });
    expect(screen.getByLabelText('Email').props).toMatchObject({ autoCapitalize: 'none' });
  });
});

describe('at launch', () => {
  it('offers another try, and a way out, when the session cannot be checked', async () => {
    const { bank } = await start({
      isSaved: true,
      prepare: ({ errors }) => (errors.loadProfile = new AppError('offline')),
    });
    expect(screen.getByText('Your session could not be checked')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeOnTheScreen();
    delete bank.errors.loadProfile;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('The app')).toBeOnTheScreen();
  });
});

describe('the lock', () => {
  it('asks by itself, and shows nothing of the app before the answer', async () => {
    const answering = Promise.withResolvers<undefined>();
    const { phone } = await start({
      isSaved: true,
      isLockOn: true,
      prepare: (_, device) => {
        device.before = answering.promise;
      },
    });
    expect(phone.reasons).toEqual(['Unlock Moneta']);
    expect(screen.queryByText('The app')).toBeNull();
    await act(async () => {
      answering.resolve(undefined);
      await answering.promise;
    });
    expect(screen.getByText('The app')).toBeOnTheScreen();
  });

  it('stays, says why, and can be tried again', async () => {
    const { phone } = await start({
      isSaved: true,
      isLockOn: true,
      prepare: (_, device) => (device.answer = 'failed'),
    });
    expect(screen.queryByText('The app')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(/not recognized/);
    phone.answer = 'cancelled';
    await fireEvent.press(screen.getByRole('button', { name: 'Unlock' }));
    expect(screen.queryByRole('alert')).toBeNull();
    phone.answer = 'confirmed';
    await fireEvent.press(screen.getByRole('button', { name: 'Unlock' }));
    expect(screen.getByText('The app')).toBeOnTheScreen();
  });

  it('can be left by logging out', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await start({
      isSaved: true,
      isLockOn: true,
      prepare: (_, device) => (device.answer = 'cancelled'),
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
    await answerDialog(alert, 'Log out');
    expect(screen.getByTestId('screen-sign-in')).toBeOnTheScreen();
  });
});

describe('the account in Settings', () => {
  const open = (options: Start = {}) =>
    start({ isSaved: true, children: <AccountSection />, ...options });
  const lockSwitch = () => screen.getByRole('switch', { name: 'Lock the app' });

  it('shows who is signed in', async () => {
    await open();
    expect(screen.getByText(demo.displayName)).toBeOnTheScreen();
    expect(screen.getByText(demo.email)).toBeOnTheScreen();
  });

  it('turns the lock on only for the owner', async () => {
    const { phone } = await open();
    phone.answer = 'failed';
    await fireEvent(lockSwitch(), 'valueChange', true);
    expect(lockSwitch().props['value']).toBe(false);
    expect(screen.getByRole('alert')).toHaveTextContent(/could not confirm/);
    phone.answer = 'confirmed';
    await fireEvent(lockSwitch(), 'valueChange', true);
    expect(lockSwitch().props['value']).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks once when it is tapped twice', async () => {
    const { phone } = await open();
    const answering = Promise.withResolvers<undefined>();
    phone.before = answering.promise;
    await fireEvent(lockSwitch(), 'valueChange', true);
    await fireEvent(lockSwitch(), 'valueChange', true);
    await act(async () => {
      answering.resolve(undefined);
      await answering.promise;
    });
    expect(phone.reasons).toHaveLength(1);
    expect(lockSwitch().props['value']).toBe(true);
    await fireEvent(lockSwitch(), 'valueChange', false);
    expect(phone.reasons).toHaveLength(2);
  });

  it('turns it off only for the owner', async () => {
    const { phone, lock } = await open();
    await fireEvent(lockSwitch(), 'valueChange', true);
    phone.answer = 'failed';
    await fireEvent(lockSwitch(), 'valueChange', false);
    expect(lockSwitch().props['value']).toBe(true);
    expect(screen.getByRole('alert')).toHaveTextContent(/still on/);
    phone.answer = 'confirmed';
    await fireEvent(lockSwitch(), 'valueChange', false);
    expect(phone.reasons.at(-1)).toBe('Turn off the app lock');
    expect(lock.isOn()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('cannot turn it on without a passcode, and can as soon as there is one', async () => {
    const { phone, lock } = await open({ prepare: (_, device) => (device.hasScreenLock = false) });
    expect(lockSwitch()).toBeDisabled();
    expect(screen.getByText(/Set a passcode/)).toBeOnTheScreen();
    phone.hasScreenLock = true;
    await act(async () => {
      lock.left();
      await lock.cameBack();
    });
    expect(lockSwitch()).toBeEnabled();
    expect(screen.queryByText(/Set a passcode/)).toBeNull();
  });

  it('asks before logging out, and says when it did not work', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { bank } = await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
    expect(bank.asked).not.toContain('endSession');
    expect(alert.mock.lastCall?.[3]).toEqual({ cancelable: true });
    bank.errors.endSession = new AppError('unknown');
    await answerDialog(alert, 'Log out');
    expect(screen.getByRole('alert')).toHaveTextContent(/still signed in/);
  });
});
