/** The Keychain of iOS outlives the app, so this must really be wired in. */
import { createAppDependencies } from './create-app-dependencies';
import { createTestSecrets, SAVED_SESSION } from './test-person';
import { createTestPorts } from './test-ports';

const start = (isInstalled: boolean, signer = createTestPorts().ports.signer) => {
  const { ports } = createTestPorts();
  const store = new Map(isInstalled ? [['installed', 'yes']] : []);
  return createAppDependencies({
    ...ports,
    signer,
    storage: {
      get: (key) => store.get(key) ?? null,
      set: (key, value) => void store.set(key, value),
    },
    secrets: createTestSecrets({ ...SAVED_SESSION, 'app-lock': 'on' }),
  }).auth;
};

it('signs nobody in with what an app that was deleted left behind', async () => {
  const { session, lock } = start(false);
  await session.restore();
  expect(session.getState().status).toBe('signedOut');
  expect(lock.isOn()).toBe(false);
});

it('keeps the session and the lock at every later start', async () => {
  const { session, lock } = start(true);
  await session.restore();
  expect(session.getState().status).toBe('signedIn');
  expect(lock.isOn()).toBe(true);
});

it.each([
  [false, 1],
  [true, 0],
])('deletes the signing key that a deleted app left (installed: %s)', (isInstalled, times) => {
  const deleteKey = jest.fn(() => Promise.resolve());
  start(isInstalled, { ...createTestPorts().ports.signer, deleteKey });
  expect(deleteKey).toHaveBeenCalledTimes(times);
});
