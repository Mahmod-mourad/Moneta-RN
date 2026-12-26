/** What the phone remembers when one person follows another. */
import { createApiClient } from '@moneta/networking';

import { demo } from '../service/fake-ports';
import { renewSession } from './auth-api';
import { createRemoteAuthRepository } from './remote-auth-repository';
import { createProfileStorage, createTokenStorage, type SecretStore } from './secure-storage';

const pairOf = (name: string) => ({ accessToken: `a-${name}`, refreshToken: `r-${name}` });
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

/** The bank answers at once, but for the profile. That comes when the test says so. */
function start() {
  const map = new Map<string, string>();
  const secrets: SecretStore = {
    get: (key) => Promise.resolve(map.get(key) ?? null),
    set: (key, value) => Promise.resolve(void map.set(key, value)),
    remove: (key) => Promise.resolve(void map.delete(key)),
    getSync: (key) => map.get(key) ?? null,
    setSync: (key, value) => void map.set(key, value),
  };
  const profile = Promise.withResolvers<string>();
  const client = createApiClient({
    baseUrl: 'https://bank.test',
    newId: () => 'id',
    storage: createTokenStorage(secrets),
    renew: renewSession,
    onSessionEvent: () => undefined,
    sleep: () => Promise.resolve(),
    fetch: (url) =>
      Promise.resolve({
        status: 200,
        headers: { get: () => null },
        text: () =>
          url.endsWith('/auth/login')
            ? Promise.resolve(JSON.stringify({ ...pairOf('next'), expiresIn: 120 }))
            : profile.promise,
      }),
  });
  return {
    client,
    bank: createRemoteAuthRepository(client, createProfileStorage(secrets)),
    answer: (id: string) => {
      profile.resolve(JSON.stringify({ ...demo, id, memberSince: '2024-01-01' }));
    },
    /** What the next launch would find. */
    remembered: () => map.get('session.profile') ?? '',
    remember: (id: string) => map.set('session.profile', JSON.stringify({ v: 1, ...demo, id })),
    hasTokens: () => map.has('session.tokens'),
  };
}

it('is nobody when the profile of the person before comes after the next sign-in', async () => {
  const { client, bank, answer, remembered } = start();
  await client.session.start(pairOf('before'));
  const late = bank.loadProfile().catch(() => undefined);
  await settle();
  await client.session.end();
  await client.session.start(pairOf('next'));
  answer('before');
  await late;
  await settle();
  expect(remembered()).toBe('');
});

it('is never the person before next to the session of the next one', async () => {
  const { bank, answer, remember, remembered, hasTokens } = start();
  remember('before');
  const signingIn = bank.signIn({ email: demo.email, password: 'secret' });
  await settle();
  // The app can be killed right now, and then opens with what is remembered.
  expect(hasTokens()).toBe(true);
  expect(remembered()).toBe('');
  answer('next');
  expect(await signingIn).toMatchObject({ id: 'next' });
  expect(remembered()).toContain('next');
});
