import { AppError } from '@/core/app-error';

import { createFakeAuth, demo } from './fake-ports';
import { createSessionStore } from './session-store';

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

const PASSWORD = 'moneta-demo-pass';
const start = (options?: { isSaved?: boolean }) => {
  const fake = createFakeAuth(options);
  const store = createSessionStore(fake.repository);
  const seen: string[] = [];
  store.subscribe(() => seen.push(store.getState().status));
  return { fake, store, seen };
};

describe('at launch', () => {
  it('has nobody signed in when nothing is saved, and does not ask the server', async () => {
    const { fake, store } = start();
    expect(store.getState()).toEqual({ status: 'restoring' });
    expect(await store.restore()).toBeNull();
    expect(store.getState()).toEqual({ status: 'signedOut', reason: 'noSession' });
    expect(fake.asked).toEqual(['hasSession']);
  });

  it('brings back the person who was signed in', async () => {
    const { store } = start({ isSaved: true });
    await store.restore();
    expect(store.getState()).toEqual({ status: 'signedIn', profile: demo });
  });

  it('says that the session ended when the server does not know it any more', async () => {
    const { fake, store } = start({ isSaved: true });
    fake.errors.loadProfile = new AppError('sessionExpired');
    expect(await store.restore()).toBeNull();
    expect(store.getState()).toEqual({ status: 'signedOut', reason: 'expired' });
  });

  it('keeps asking possible when there is no connection', async () => {
    const { fake, store, seen } = start({ isSaved: true });
    fake.errors.loadProfile = new AppError('offline');
    expect(await store.restore()).toBe('offline');
    expect(store.getState().status).toBe('restoring');
    delete fake.errors.loadProfile;
    expect(await store.restore()).toBeNull();
    expect(seen).toEqual(['signedIn']);
  });

  it('does not sign a person in who logged out before the answer came', async () => {
    const { fake, store } = start({ isSaved: true });
    const answering = Promise.withResolvers<typeof demo>();
    fake.repository.loadProfile = () => answering.promise;
    const restored = store.restore();
    await jest.advanceTimersByTimeAsync(0);
    await store.logOut();
    answering.resolve(demo);
    await restored;
    expect(store.getState()).toEqual({ status: 'signedOut', reason: 'loggedOut' });
  });
});

describe('at launch, with the person remembered', () => {
  const remembering = () => {
    const rig = start({ isSaved: true });
    rig.fake.remembered = { ...demo, displayName: 'Old name' };
    return rig;
  };
  const name = (store: ReturnType<typeof start>['store']) => {
    const state = store.getState();
    return state.status === 'signedIn' ? state.profile.displayName : state.status;
  };

  it('opens before the server answers, and then takes the new name', async () => {
    const { fake, store } = remembering();
    const answering = Promise.withResolvers<undefined>();
    const { loadProfile } = fake.repository;
    fake.repository.loadProfile = () => answering.promise.then(loadProfile);
    expect(await store.restore()).toBeNull();
    expect(name(store)).toBe('Old name');
    answering.resolve(undefined);
    await jest.advanceTimersByTimeAsync(0);
    expect(name(store)).toBe('Demo');
  });

  it('stays with that person when the server names somebody else', async () => {
    const { fake, store } = remembering();
    fake.repository.loadProfile = () => Promise.resolve({ ...demo, id: 'u2', displayName: 'Sam' });
    await store.restore();
    await jest.advanceTimersByTimeAsync(0);
    expect(name(store)).toBe('Old name');
  });

  it('opens without a connection', async () => {
    const { fake, store } = remembering();
    fake.errors.loadProfile = new AppError('offline');
    expect(await store.restore()).toBeNull();
    await jest.advanceTimersByTimeAsync(0);
    expect(name(store)).toBe('Old name');
  });

  it('does not sign a person in again who logged out before the server answered', async () => {
    const { fake, store } = remembering();
    const answering = Promise.withResolvers<undefined>();
    fake.repository.loadProfile = () => answering.promise.then(() => demo);
    await store.restore();
    await store.logOut();
    answering.resolve(undefined);
    await jest.advanceTimersByTimeAsync(0);
    expect(name(store)).toBe('signedOut');
  });
});

describe('signing in', () => {
  it('sends nothing when the input is plainly wrong', async () => {
    const { fake, store } = start();
    expect(await store.signIn('demo', PASSWORD)).toEqual({
      type: 'invalid',
      problem: 'invalidEmail',
    });
    expect(fake.asked).toEqual([]);
  });

  it('tells everyone who listens', async () => {
    const { store, seen } = start();
    expect(await store.signIn(demo.email, PASSWORD)).toEqual({ type: 'signedIn', profile: demo });
    expect(seen).toEqual(['signedIn']);
  });

  it.each(['unauthorized', 'rateLimited', 'offline', 'timeout'] as const)(
    'stays signed out after: %s',
    async (failure) => {
      const { fake, store, seen } = start();
      fake.errors.signIn = new AppError(failure);
      expect(await store.signIn(demo.email, PASSWORD)).toEqual({ type: 'failed', failure });
      expect(seen).toEqual([]);
    },
  );
});

describe('logging out', () => {
  const signedIn = async () => {
    const rig = start();
    await rig.store.signIn(demo.email, PASSWORD);
    return rig;
  };

  it('is done on the phone before the server answers', async () => {
    const { fake, store } = await signedIn();
    fake.errors.tellServer = new AppError('offline');
    expect(await store.logOut()).toBe('loggedOut');
    expect(store.getState()).toEqual({ status: 'signedOut', reason: 'loggedOut' });
    expect(fake.isSaved).toBe(false);
    expect(fake.asked).toContain('tellServer');
  });

  it('says so when the phone kept the session', async () => {
    const { fake, store } = await signedIn();
    fake.errors.endSession = new AppError('unknown');
    expect(await store.logOut()).toBe('failed');
    expect(store.getState().status).toBe('signedIn');
  });

  it('shows no notice when the session also ends on the server after that', async () => {
    const { store } = await signedIn();
    await store.logOut();
    store.expired();
    expect(store.getState()).toEqual({ status: 'signedOut', reason: 'loggedOut' });
  });
});

it('goes to signed out when the server ends the session, and stops telling who left', async () => {
  const { store, seen } = start();
  await store.signIn(demo.email, PASSWORD);
  const listener = jest.fn();
  store.subscribe(listener)();
  store.expired();
  expect(store.getState()).toEqual({ status: 'signedOut', reason: 'expired' });
  expect(seen).toEqual(['signedIn', 'signedOut']);
  expect(listener).not.toHaveBeenCalled();
});
