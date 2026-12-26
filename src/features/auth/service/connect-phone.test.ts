import { AppLock } from './app-lock';
import { connectPhone } from './connect-phone';
import { createFakeAuth, createFakePhone, demo } from './fake-ports';
import { createSessionStore } from './session-store';

const PASSWORD = 'moneta-demo-pass';

function start() {
  const phone = createFakePhone();
  const session = createSessionStore(createFakeAuth({ isSaved: true }).repository);
  const lock = new AppLock(phone.repository, phone.guard, phone.now);
  const nothing = (): void => undefined;
  const says = { background: nothing, foreground: nothing };
  const covers: boolean[] = [];
  const lockedWhenUncovered: boolean[] = [];
  const onSignedOut = jest.fn();
  connectPhone(session, lock, {
    onBackground: (listener) => (says.background = listener),
    onForeground: (listener) => (says.foreground = listener),
    coverInAppSwitcher: (isOn) => covers.push(isOn),
    uncover: () => lockedWhenUncovered.push(lock.getState().isLocked),
    onSignedOut,
  });
  const away = (ms: number) => {
    says.background();
    phone.time += ms;
    says.foreground();
  };
  return { session, lock, covers, lockedWhenUncovered, onSignedOut, away };
}

it('locks a person who comes back late, and not one who comes back soon', async () => {
  const { session, lock, away } = start();
  await session.restore();
  await lock.unlock('Unlock');
  away(5_000);
  expect(lock.getState().isLocked).toBe(false);
  away(31_000);
  expect(lock.getState().isLocked).toBe(true);
});

it('shows the app again only after the lock has decided', async () => {
  const { session, lock, lockedWhenUncovered, away } = start();
  await session.restore();
  await lock.unlock('Unlock');
  away(5_000);
  away(31_000);
  await session.logOut();
  away(31_000);
  expect(lockedWhenUncovered).toEqual([false, true, false]);
});

it('covers the app in the app switcher only while somebody is signed in', async () => {
  const { session, covers } = start();
  await session.restore();
  await session.logOut();
  await session.signIn(demo.email, PASSWORD);
  expect(covers).toEqual([true, false, true]);
});

it('forgets the person at log out, and opens the lock, because the next one has a password to type', async () => {
  const { session, lock, onSignedOut, away } = start();
  await session.restore();
  expect(onSignedOut).not.toHaveBeenCalled();
  await session.logOut();
  expect(onSignedOut).toHaveBeenCalledTimes(1);
  expect(lock.getState().isLocked).toBe(false);
  // Time away on the sign-in screen does not lock the person who signs in after it.
  away(60_000);
  await session.signIn(demo.email, PASSWORD);
  expect(lock.getState().isLocked).toBe(false);
});
