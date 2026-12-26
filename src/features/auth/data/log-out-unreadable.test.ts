/** The way out must work when the Keychain cannot be read. */
import { createApiClient } from '@moneta/networking';

import { renewSession } from './auth-api';
import { createRemoteAuthRepository } from './remote-auth-repository';
import { createTokenStorage } from './secure-storage';

it('logs out on this phone although the saved session cannot be read', async () => {
  const removed: string[] = [];
  const bank = createRemoteAuthRepository(
    createApiClient({
      baseUrl: 'https://bank.test',
      newId: () => 'id',
      renew: renewSession,
      onSessionEvent: () => undefined,
      fetch: () => Promise.reject(new Error('nothing may be sent')),
      storage: createTokenStorage({
        get: () => Promise.reject(new Error('errSecInteractionNotAllowed')),
        set: () => Promise.resolve(),
        remove: (key) => Promise.resolve(void removed.push(key)),
        getSync: () => null,
        setSync: () => undefined,
      }),
    }),
  );
  const tellServer = await bank.endSession();
  await tellServer();
  expect(removed).toEqual(['session.tokens']);
  expect(await bank.hasSession()).toBe(false);
});
