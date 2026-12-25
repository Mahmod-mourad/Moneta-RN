/** For tests: a person, their phone and the bank that knows them. */
import type { AppPorts } from './create-app-dependencies';

/** What the bank answers in tests, for each path. */
const BANK: Record<string, object> = {
  '/auth/login': { accessToken: 'access', refreshToken: 'refresh' },
  '/auth/logout': {},
  '/me': { id: 'u1', email: 'demo@moneta.test', displayName: 'Demo' },
};

export const SAVED_SESSION = {
  'session.tokens': JSON.stringify({ v: 1, accessToken: 'access', refreshToken: 'refresh' }),
};

export function createTestSecrets(values: Record<string, string>): AppPorts['secrets'] {
  const map = new Map(Object.entries(values));
  return {
    get: (key) => Promise.resolve(map.get(key) ?? null),
    set: (key, value) => Promise.resolve(void map.set(key, value)),
    remove: (key) => Promise.resolve(void map.delete(key)),
    getSync: (key) => map.get(key) ?? null,
    setSync: (key, value) => void map.set(key, value),
  };
}

/** A phone with a face set up, whose owner is always there. */
export const testOwner: AppPorts['owner'] = {
  hasScreenLock: () => true,
  isEnrolled: () => Promise.resolve(true),
  hasFace: () => Promise.resolve(true),
  hasFingerprint: () => Promise.resolve(false),
  authenticate: () => Promise.resolve({ success: true }),
};

export const testBank: AppPorts['bank'] = {
  baseUrl: 'https://bank.test',
  newId: () => 'id',
  fetch: (url: string) => {
    const body = BANK[url.replace('https://bank.test', '')];
    return Promise.resolve({
      status: body === undefined ? 404 : 200,
      headers: { get: () => null },
      text: () => Promise.resolve(JSON.stringify(body ?? {})),
    });
  },
};
