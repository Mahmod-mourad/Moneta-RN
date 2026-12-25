import { createApiClient } from '@moneta/networking';

import { AppError } from '@/core/app-error';

import { demo } from '../service/fake-ports';
import { renewSession } from './auth-api';
import { createDeviceOwnerGuard, type OwnerDevice } from './device-owner-guard';
import { forgetOldInstallation } from './first-launch';
import { createRemoteAuthRepository } from './remote-auth-repository';
import {
  createLockRepository,
  createProfileStorage,
  createTokenStorage,
  type SecretStore,
} from './secure-storage';

const pair = { accessToken: 'a-1', refreshToken: 'r-1' };
const saved = JSON.stringify({ v: 1, ...pair });

function createSecrets(values: Record<string, string> = {}) {
  const map = new Map(Object.entries(values));
  const secrets: SecretStore = {
    get: (key) => Promise.resolve(map.get(key) ?? null),
    set: (key, value) => Promise.resolve(void map.set(key, value)),
    remove: (key) => Promise.resolve(void map.delete(key)),
    getSync: (key) => map.get(key) ?? null,
    setSync: (key, value) => void map.set(key, value),
  };
  return { map, secrets };
}

describe('the saved tokens', () => {
  it('come back as they were saved, in one item', async () => {
    const { map, secrets } = createSecrets();
    const storage = createTokenStorage(secrets);
    await storage.save(pair);
    expect(map.size).toBe(1);
    expect(await storage.load()).toEqual(pair);
    await storage.clear();
    expect(await storage.load()).toBeNull();
  });

  it.each(['', '{', '{"v":2,"accessToken":"a","refreshToken":"b"}', '{"v":1,"accessToken":"a"}'])(
    'are thrown away when they cannot be used: %j',
    async (text) => {
      const { map, secrets } = createSecrets({ 'session.tokens': text });
      expect(await createTokenStorage(secrets).load()).toBeNull();
      expect(map.size).toBe(0);
    },
  );
});

describe('the remembered person', () => {
  it('comes back, and goes away with the session', async () => {
    const { map, secrets } = createSecrets();
    const profile = createProfileStorage(secrets);
    expect(await profile.load()).toBeNull();
    await profile.save(demo);
    expect(await profile.load()).toEqual(demo);
    await createTokenStorage(secrets).clear();
    expect(map.size).toBe(0);
  });

  it.each(['', '{', '{"v":1,"id":""}'])('is nobody when it cannot be read: %j', async (text) => {
    const { secrets } = createSecrets({ 'session.profile': text });
    expect(await createProfileStorage(secrets).load()).toBeNull();
  });
});

describe('the choice to lock', () => {
  it('is off until somebody turns it on', () => {
    const { secrets } = createSecrets();
    const lock = createLockRepository(secrets);
    expect(lock.isOn()).toBe(false);
    lock.setOn(true);
    expect(lock.isOn()).toBe(true);
    lock.setOn(false);
    expect(lock.isOn()).toBe(false);
  });

  it('stays on when the saved value is a strange one', () => {
    expect(createLockRepository(createSecrets({ 'app-lock': '?' }).secrets).isOn()).toBe(true);
  });
});

describe('the first start of an installation', () => {
  const start = (isInstalled: boolean) => {
    const { secrets } = createSecrets({ 'session.tokens': saved, 'app-lock': 'on' });
    const marker = { exists: jest.fn(() => isInstalled), write: jest.fn() };
    return { secrets, marker };
  };

  it('forgets the person before', async () => {
    const { secrets, marker } = start(false);
    expect(forgetOldInstallation(secrets, marker)).toBe(true);
    expect(await createTokenStorage(secrets).load()).toBeNull();
    expect(createLockRepository(secrets).isOn()).toBe(false);
    expect(marker.write).toHaveBeenCalledTimes(1);
  });

  it('keeps everything at the next starts', async () => {
    const { secrets, marker } = start(true);
    expect(forgetOldInstallation(secrets, marker)).toBe(true);
    expect(await createTokenStorage(secrets).load()).toEqual(pair);
    expect(marker.write).not.toHaveBeenCalled();
  });

  it('is not sure when storage fails, and tries again next time', () => {
    const { secrets, marker } = start(false);
    secrets.setSync = () => {
      throw new Error('locked');
    };
    expect(forgetOldInstallation(secrets, marker)).toBe(false);
    expect(marker.write).not.toHaveBeenCalled();
  });

  it('is not sure when the marker cannot be read', () => {
    const { secrets, marker } = start(true);
    marker.exists.mockImplementation(() => {
      throw new Error('disk');
    });
    expect(forgetOldInstallation(secrets, marker)).toBe(false);
  });
});

describe('the owner of the phone', () => {
  const device = (changes: Partial<OwnerDevice> = {}): OwnerDevice => ({
    hasScreenLock: () => true,
    authenticate: () => Promise.resolve({ success: true }),
    ...changes,
  });
  const guardOf = (changes: Partial<OwnerDevice>) =>
    createDeviceOwnerGuard(device(changes), () => 'إلغاء');

  it.each([true, false])('can be checked when the phone has a screen lock: %s', (hasLock) => {
    expect(guardOf({ hasScreenLock: () => hasLock }).hasScreenLock()).toBe(hasLock);
  });

  it.each([
    ['user_cancel', 'cancelled'],
    ['system_cancel', 'cancelled'],
    ['authentication_failed', 'failed'],
    ['lockout', 'failed'],
    // Must never open the app: only the phone itself can say that it has no screen lock.
    ['not_enrolled', 'unavailable'],
    ['passcode_not_set', 'unavailable'],
    ['unknown: -1, something', 'unavailable'],
  ])('%s means %s', async (error, answer) => {
    const authenticate = () => Promise.resolve({ success: false, error } as const);
    const guard = guardOf({ authenticate: authenticate as never });
    expect(await guard.ask('Unlock')).toBe(answer);
  });

  it('is asked in the language of the app, also on the button to close', async () => {
    const authenticate = jest.fn(device().authenticate);
    await guardOf({ authenticate }).ask('فتح القفل');
    expect(authenticate).toHaveBeenCalledWith('فتح القفل', 'إلغاء');
  });

  it('is not asked on a phone without a screen lock', async () => {
    const authenticate = jest.fn(device().authenticate);
    const guard = guardOf({ hasScreenLock: () => false, authenticate });
    expect(await guard.ask('Unlock')).toBe('noScreenLock');
    expect(authenticate).not.toHaveBeenCalled();
  });
});

describe('the bank', () => {
  const profile = JSON.stringify({ ...demo, memberSince: '2024-01-01' });
  /** `answers` has a status and a body for each path. The rest is 404. */
  function start(answers: Record<string, [number, string]>) {
    const { map, secrets } = createSecrets();
    const sent: { path: string; body?: string; token?: string }[] = [];
    const client = createApiClient({
      baseUrl: 'https://bank.test',
      newId: () => 'id',
      storage: createTokenStorage(secrets),
      renew: renewSession,
      onSessionEvent: () => undefined,
      sleep: () => Promise.resolve(),
      fetch: (url, { body, headers }) => {
        const path = url.replace('https://bank.test', '');
        const token = headers['Authorization'];
        sent.push({ path, ...(body && { body }), ...(token && { token }) });
        const [status, text] = answers[path] ?? [404, ''];
        return Promise.resolve({
          status,
          headers: { get: () => null },
          text: () => Promise.resolve(text),
        });
      },
    });
    return {
      map,
      secrets,
      sent,
      client,
      bank: createRemoteAuthRepository(client, createProfileStorage(secrets)),
    };
  }
  const login: [number, string] = [200, JSON.stringify({ ...pair, expiresIn: 120 })];
  const credentials = { email: demo.email, password: 'secret' };
  const loggedOut = { path: '/auth/logout', body: '{"refreshToken":"r-1"}' };

  it('signs in, saves the session and gives the profile', async () => {
    const { bank, sent } = start({ '/auth/login': login, '/me': [200, profile] });
    expect(await bank.signIn(credentials)).toEqual(demo);
    expect(await bank.hasSession()).toBe(true);
    expect(await bank.savedProfile()).toEqual(demo);
    expect(sent).toEqual([
      { path: '/auth/login', body: JSON.stringify(credentials) },
      { path: '/me', token: 'Bearer a-1' },
    ]);
  });

  it('says that the email or password is wrong', async () => {
    const { bank, map } = start({ '/auth/login': [401, ''] });
    await expect(bank.signIn(credentials)).rejects.toEqual(new AppError('unauthorized'));
    expect(map.size).toBe(0);
  });

  it.each([
    [[500, ''], 'serverUnavailable'],
    [[200, '{"id":7}'], 'unknown'],
  ] as const)('leaves no session behind when the profile does not come: %j', async (me, why) => {
    const { bank, map, sent } = start({ '/auth/login': login, '/me': [...me] });
    await expect(bank.signIn(credentials)).rejects.toMatchObject({ failure: why });
    expect(sent.at(-1)).toEqual(loggedOut);
    expect(map.size).toBe(0);
    expect(await bank.hasSession()).toBe(false);
  });

  it('forgets the person before when the profile of the next one does not come', async () => {
    const { bank, map } = start({ '/auth/login': login, '/me': [500, ''] });
    map.set('session.profile', JSON.stringify({ v: 1, ...demo, id: 'before' }));
    await expect(bank.signIn(credentials)).rejects.toThrow();
    expect(await bank.savedProfile()).toBeNull();
  });

  it('does not remember a person whose session ended before the answer came', async () => {
    const { bank, client, map } = start({ '/me': [200, profile] });
    await client.session.start(pair);
    const late = bank.loadProfile();
    await client.session.end();
    await expect(late).rejects.toEqual(new AppError('sessionExpired'));
    expect(map.size).toBe(0);
  });

  it('forgets the session first and tells the server after', async () => {
    const { bank, sent } = start({
      '/auth/login': login,
      '/me': [200, profile],
      '/auth/logout': [204, ''],
    });
    await bank.signIn(credentials);
    const tellServer = await bank.endSession();
    expect(await bank.hasSession()).toBe(false);
    expect(sent.at(-1)?.path).toBe('/me');
    await tellServer();
    expect(sent.at(-1)).toEqual(loggedOut);
  });

  it('tells the server when the phone refuses to save the new session', async () => {
    const { bank, secrets, sent } = start({ '/auth/login': login });
    secrets.set = () => Promise.reject(new Error('full'));
    await expect(bank.signIn(credentials)).rejects.toBeInstanceOf(AppError);
    expect(sent.at(-1)).toEqual(loggedOut);
  });

  it('changes nothing when the phone cannot delete the session, and ends it at the next try', async () => {
    const { bank, secrets, sent } = start({
      '/auth/login': login,
      '/me': [200, profile],
      '/auth/logout': [204, ''],
    });
    await bank.signIn(credentials);
    const { remove } = secrets;
    secrets.remove = () => Promise.reject(new Error('locked'));
    await expect(bank.endSession()).rejects.toBeInstanceOf(AppError);
    expect(await bank.loadProfile()).toEqual(demo);
    secrets.remove = remove;
    const tellServer = await bank.endSession();
    await tellServer();
    expect(sent.at(-1)).toEqual(loggedOut);
  });
});
