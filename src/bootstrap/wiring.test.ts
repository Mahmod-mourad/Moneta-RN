/** What the composition root connects, seen from the outside. */
import type { ApiClientOptions } from '@moneta/networking';

import { createQueryClient } from '@/api/create-query-client';

import { createAppDependencies } from './create-app-dependencies';
import { testOwner } from './test-person';
import { createTestPorts } from './test-ports';

type Fetch = NonNullable<ApiClientOptions['fetch']>;

const answer = (status: number, body: object) =>
  Promise.resolve({
    status,
    headers: { get: () => null },
    text: () => Promise.resolve(JSON.stringify(body)),
  });
const profile = { id: 'u1', email: 'demo@moneta.test', displayName: 'Demo' };

it('names the field in the log when the bank renamed it', async () => {
  const { id, email, displayName } = profile;
  const outcomes: string[] = [];
  const { ports } = createTestPorts();
  const { auth } = createAppDependencies({
    ...ports,
    bank: {
      ...ports.bank,
      fetch: () => answer(200, { id, email, name: displayName }),
      log: ({ outcome }) => outcomes.push(outcome),
    },
  });
  expect(await auth.session.restore()).toBe('unknown');
  expect(outcomes).toEqual(['200', 'does not fit: displayName']);
});

it('signs the person out when the bank ends the session', async () => {
  const bank = { hasEnded: false };
  const fetch: Fetch = () => (bank.hasEnded ? answer(401, {}) : answer(200, profile));
  const { ports } = createTestPorts();
  const { auth, accounts } = createAppDependencies({ ...ports, bank: { ...ports.bank, fetch } });
  await auth.session.restore();
  expect(auth.session.getState().status).toBe('signedIn');
  bank.hasEnded = true;
  // Any request would do.
  await expect(accounts.refresh()).rejects.toMatchObject({ failure: 'sessionExpired' });
  expect(auth.session.getState()).toEqual({ status: 'signedOut', reason: 'expired' });
});

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

it('removes the saved data at log out', async () => {
  const { ports } = createTestPorts();
  const { auth, accounts } = createAppDependencies(ports);
  await auth.session.restore();
  await accounts.refresh();
  expect(ports.personFile.exists()).toBe(true);
  await auth.session.logOut();
  await settle();
  expect(ports.personFile.exists()).toBe(false);
  await expect(accounts.overview()).rejects.toThrow('closed');
});

it('forgets at log out what the person asked', async () => {
  const { ports } = createTestPorts();
  const { auth, assistant } = createAppDependencies(ports);
  await auth.session.restore();
  assistant.ask('how much?');
  expect(assistant.getState()).toHaveLength(1);
  await auth.session.logOut();
  expect(assistant.getState()).toEqual([]);
});

it('removes it at the next start when the app was killed in the middle of a log out', async () => {
  const { ports } = createTestPorts();
  const before = createAppDependencies(ports);
  await before.auth.session.restore();
  await before.accounts.refresh();
  // The tokens go first, and here the app is killed.
  await ports.secrets.remove('session.tokens');
  await createAppDependencies(ports).auth.session.restore();
  await settle();
  expect(ports.personFile.exists()).toBe(false);
});

it('asks for the owner of the phone in the language of the app', async () => {
  const authenticate = jest.fn(testOwner.authenticate);
  const { ports } = createTestPorts({ phone: ['ar-EG'] });
  const { auth } = createAppDependencies({ ...ports, owner: { ...testOwner, authenticate } });
  await auth.lock.turnOn('فتح القفل');
  expect(authenticate).toHaveBeenCalledWith('فتح القفل', 'إلغاء');
});

it('leaves repeating to the API client', async () => {
  const queries = createQueryClient();
  const asked = jest.fn(() => Promise.reject(new Error('offline')));
  const query = { queryKey: ['x'], queryFn: asked, retryDelay: 0 };
  await expect(queries.query(query)).rejects.toThrow('offline');
  expect(asked).toHaveBeenCalledTimes(1);
  expect(queries.getDefaultOptions().mutations?.retry).toBe(false);
  // Or its timer keeps Jest from ending.
  queries.clear();
});
