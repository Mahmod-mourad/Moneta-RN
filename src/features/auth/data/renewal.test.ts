/**
 * The renewal that the app really uses: its address, what it
 * sends, and what it does with the answer. The tests of the package bring a renewal of their own.
 */
import { createApiClient, type SessionEvent } from '@moneta/networking';

import { demo } from '../service/fake-ports';
import { renewSession, signInRequest } from './auth-api';
import { createRemoteAuthRepository } from './remote-auth-repository';
import { createProfileStorage, createTokenStorage, type SecretStore } from './secure-storage';

const saved = (accessToken: string, refreshToken: string) =>
  JSON.stringify({ v: 1, accessToken, refreshToken });

function start(refresh: [number, string]) {
  const map = new Map([['session.tokens', saved('a-1', 'r-1')]]);
  const secrets: SecretStore = {
    get: (key) => Promise.resolve(map.get(key) ?? null),
    set: (key, value) => Promise.resolve(void map.set(key, value)),
    remove: (key) => Promise.resolve(void map.delete(key)),
    getSync: (key) => map.get(key) ?? null,
    setSync: (key, value) => void map.set(key, value),
  };
  const sent: string[] = [];
  const events: SessionEvent[] = [];
  const answerTo = (path: string, token: string | undefined): [number, string] => {
    if (path === '/auth/refresh') return refresh;
    if (path !== '/me') return [404, ''];
    return token === 'Bearer a-2' ? [200, JSON.stringify(demo)] : [401, ''];
  };
  const client = createApiClient({
    baseUrl: 'https://bank.test',
    newId: () => 'id',
    storage: createTokenStorage(secrets),
    renew: renewSession,
    onSessionEvent: (event) => events.push(event),
    sleep: () => Promise.resolve(),
    fetch: (url, { method, body, headers }) => {
      const path = url.replace('https://bank.test', '');
      sent.push([method, path, body ?? headers['Authorization']].join(' '));
      const [status, text] = answerTo(path, headers['Authorization']);
      return Promise.resolve({
        status,
        headers: { get: () => null },
        text: () => Promise.resolve(text),
      });
    },
  });
  const bank = createRemoteAuthRepository(client, createProfileStorage(secrets));
  return { map, sent, events, client, bank };
}

it('buys a new pair with the refresh token, saves it and asks again', async () => {
  const { bank, sent, map } = start([
    200,
    JSON.stringify({ accessToken: 'a-2', refreshToken: 'r-2', expiresIn: 120 }),
  ]);
  expect(await bank.loadProfile()).toEqual(demo);
  expect(sent).toEqual([
    'GET /me Bearer a-1',
    'POST /auth/refresh {"refreshToken":"r-1"}',
    'GET /me Bearer a-2',
  ]);
  expect(map.get('session.tokens')).toBe(saved('a-2', 'r-2'));
});

it('ends the session when the bank refuses the refresh token', async () => {
  const { bank, events, map } = start([401, '{"error":{"code":"token_reused"}}']);
  await expect(bank.loadProfile()).rejects.toMatchObject({ failure: 'sessionExpired' });
  expect(events).toEqual(['expired']);
  expect(map.size).toBe(0);
});

it.each(['{}', '{"accessToken":"a-2"}', '{"accessToken":"a-2","refreshToken":""}'])(
  'takes no half pair: %s',
  async (text) => {
    const { client, map } = start([200, text]);
    expect(() => signInRequest({ email: 'e', password: 'p' }).parse(JSON.parse(text))).toThrow();
    await expect(
      client.send({ method: 'GET', path: ['me'], parse: (body) => body }),
    ).rejects.toThrow();
    expect(map.get('session.tokens')).toBe(saved('a-1', 'r-1'));
  },
);
