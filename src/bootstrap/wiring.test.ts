/** What the composition root connects, seen from the outside. */
import type { ApiClientOptions } from '@moneta/networking';

import { createAppDependencies } from './create-app-dependencies';
import { createQueryClient } from './create-query-client';
import { testOwner } from './test-person';
import { createTestPorts } from './test-ports';

it('signs the person out when the bank ends the session', async () => {
  const bank = { hasEnded: false };
  const profile = JSON.stringify({ id: 'u1', email: 'demo@moneta.test', displayName: 'Demo' });
  const fetch: NonNullable<ApiClientOptions['fetch']> = () =>
    Promise.resolve({
      status: bank.hasEnded ? 401 : 200,
      headers: { get: () => null },
      text: () => Promise.resolve(bank.hasEnded ? '' : profile),
    });
  const { ports } = createTestPorts();
  const { auth } = createAppDependencies({ ...ports, bank: { ...ports.bank, fetch } });
  await auth.session.restore();
  expect(auth.session.getState().status).toBe('signedIn');
  bank.hasEnded = true;
  // Any request would do. This is the only one there is today.
  await auth.session.restore();
  expect(auth.session.getState()).toEqual({ status: 'signedOut', reason: 'expired' });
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
