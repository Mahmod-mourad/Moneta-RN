/** What the check at launch does with a bad or a late answer. */
import { AppError, type AppFailure } from '@/core/app-error';

import { createFakeAuth, demo } from './fake-ports';
import { createSessionStore } from './session-store';

it.each<AppFailure>(['serverUnavailable', 'timeout', 'rateLimited', 'rejected', 'unknown'])(
  'keeps the session when the bank has a problem: %s',
  async (failure) => {
    const bank = createFakeAuth({ isSaved: true });
    bank.errors.loadProfile = new AppError(failure);
    const store = createSessionStore(bank.repository);
    expect(await store.restore()).toBe(failure);
    expect(store.getState()).toEqual({ status: 'restoring' });
    delete bank.errors.loadProfile;
    expect(await store.restore()).toBeNull();
    expect(store.getState().status).toBe('signedIn');
  },
);

it('does not sign in again when the answer comes after a log out', async () => {
  const bank = createFakeAuth({ isSaved: true });
  const answering = Promise.withResolvers<undefined>();
  bank.repository.loadProfile = async () => {
    await answering.promise;
    return demo;
  };
  const store = createSessionStore(bank.repository);
  const restoring = store.restore();
  await store.logOut();
  answering.resolve(undefined);
  await restoring;
  expect(store.getState()).toEqual({ status: 'signedOut', reason: 'loggedOut' });
});
