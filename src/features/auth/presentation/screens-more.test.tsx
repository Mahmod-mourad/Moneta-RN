/** Words, places and announcements of the auth screens. */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { Alert, Text } from 'react-native';

import { AppError, type AppFailure } from '@/core/app-error';
import { listenToAnnouncements } from '@/design-system/test-announcements';
import { createI18n } from '@/i18n/create-i18n';

import { AppLock } from '../service/app-lock';
import { createFakeAuth, createFakePhone, demo } from '../service/fake-ports';
import { createSessionStore } from '../service/session-store';
import { AccountSection } from './AccountSection';
import { AuthProvider } from './auth-context';
import { SessionGate } from './SessionGate';

function start({
  isSaved = false,
  isLockOn = false,
  inSettings = false,
  hasOpenTransfer = false,
  hasUnsentNotes = false,
} = {}) {
  const bank = createFakeAuth({ isSaved });
  const phone = createFakePhone({ isOn: isLockOn });
  const session = createSessionStore(bank.repository);
  const lock = new AppLock(phone.repository, phone.guard, phone.now);
  const said = listenToAnnouncements();
  const show = () =>
    render(
      <I18nextProvider i18n={createI18n('en')}>
        <AuthProvider
          auth={{
            session,
            lock,
            hasOpenTransfer: () => hasOpenTransfer,
            hasUnsentNotes: () => hasUnsentNotes,
            isDemo: false,
          }}
        >
          <SessionGate>{inSettings ? <AccountSection /> : <Text>The app</Text>}</SessionGate>
        </AuthProvider>
      </I18nextProvider>,
    );
  return { bank, phone, session, show, said };
}

const signIn = async (password = 'secret') => {
  await fireEvent.changeText(screen.getByLabelText('Email'), demo.email);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
};

afterEach(() => {
  jest.restoreAllMocks();
});

it.each<[AppFailure, RegExp]>([
  ['unauthorized', /email or password is wrong/],
  ['rateLimited', /Too many tries/],
  ['offline', /could not be reached/],
  ['timeout', /took too long/],
  ['serverUnavailable', /has a problem right now/],
  ['unknown', /Something went wrong/],
])('says and shows why signing in failed: %s', async (failure, words) => {
  const { bank, show, said } = start();
  await show();
  bank.errors.signIn = new AppError(failure);
  await signIn();
  expect(screen.getByRole('alert')).toHaveTextContent(words);
  expect(said().join()).toMatch(words);
});

it('puts a problem of the password under the password', async () => {
  const { show } = start();
  await show();
  await signIn('');
  const page = JSON.stringify(screen.toJSON());
  const at = (words: string) => page.indexOf(words);
  expect(at('Enter your password.')).toBeGreaterThan(at('sign-in-password'));
});

it('says aloud that the session ended', async () => {
  const { bank, show, said } = start({ isSaved: true });
  bank.errors.loadProfile = new AppError('sessionExpired');
  await show();
  expect(await screen.findByTestId('screen-sign-in')).toBeOnTheScreen();
  expect(said()).toContain('Your session ended. Sign in again to continue.');
});

it('asks for the owner only after it is known that somebody is signed in', async () => {
  const { bank, phone, show } = start({ isLockOn: true });
  const answering = Promise.withResolvers<undefined>();
  bank.before = answering.promise;
  await show();
  expect(screen.getByTestId('screen-restore')).toBeOnTheScreen();
  await act(async () => {
    answering.resolve(undefined);
    await answering.promise;
  });
  expect(screen.getByTestId('screen-sign-in')).toBeOnTheScreen();
  expect(phone.reasons).toEqual([]);
});

it('says aloud why the app stays locked', async () => {
  const { phone, show, said } = start({ isSaved: true, isLockOn: true });
  phone.answer = 'failed';
  await show();
  expect(said().join()).toMatch(/not recognized/);
});

it('says aloud that the lock was not turned on', async () => {
  const { phone, show, said } = start({ isSaved: true, inSettings: true });
  await show();
  phone.answer = 'failed';
  await fireEvent(screen.getByRole('switch', { name: 'Lock the app' }), 'valueChange', true);
  expect(said().join()).toMatch(/could not confirm/);
});

it('explains a setting that cannot be read, and shows it as on', async () => {
  const { phone, session, show } = start({ isSaved: true, inSettings: true });
  await session.restore();
  await show();
  await act(async () => {
    phone.isBroken = true;
    await Promise.resolve();
  });
  await screen.unmount();
  await show();
  expect(screen.getByText(/could not be read/)).toBeOnTheScreen();
  expect(screen.getByRole('switch', { name: 'Lock the app' }).props['value']).toBe(true);
});

it('shows the lock as off, and fixed, on a phone that has no passcode any more', async () => {
  const { phone, show } = start({ isSaved: true, isLockOn: true, inSettings: true });
  phone.hasScreenLock = false;
  await show();
  const lockSwitch = screen.getByRole('switch', { name: 'Lock the app' });
  expect(lockSwitch).toBeDisabled();
  expect(lockSwitch.props['value']).toBe(false);
});

it('offers the lock on a phone that cannot say whether it has a screen lock', async () => {
  const { phone, show } = start({ isSaved: true, inSettings: true });
  phone.guard.hasScreenLock = () => {
    throw new Error('no activity');
  };
  await show();
  expect(screen.getByRole('switch', { name: 'Lock the app' })).toBeEnabled();
});

it.each([
  [{}, /^You need your password to sign in again.$/],
  [
    { hasOpenTransfer: true },
    /^One transfer has no answer yet. If you log out, this phone forgets/,
  ],
  [{ hasUnsentNotes: true }, /^What you wrote on a transaction has not reached your bank yet/],
  [{ hasOpenTransfer: true, hasUnsentNotes: true }, /^One transfer .*\n\nWhat you wrote/],
])('says before logging out what is lost: %j', async (losses, note) => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const { show } = start({ isSaved: true, inSettings: true, ...losses });
  await show();
  await fireEvent.press(await screen.findByRole('button', { name: 'Log out' }));
  expect(alert.mock.lastCall?.[1]).toMatch(note);
  alert.mockRestore();
});
