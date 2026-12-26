import type { ApiClient } from '@moneta/networking';

import { translated } from '@/api/to-app-error';

import type { AuthRepository } from '../service/auth-repository';
import type { ProfileStorage } from './secure-storage';
import { profileRequest, signInRequest, signOutRequest } from './auth-api';

/** Asks the bank who is signed in, and remembers it for a launch without a connection. */
function profileLoader({ send, session }: ApiClient, saved: ProfileStorage) {
  return async () => {
    const asked = await session.current();
    const profile = await send(profileRequest);
    // Rejects when nobody is signed in any more: a late answer must not bring a name back.
    const isCurrent = (await session.current()) === asked;
    // When it is not saved, only the next launch without a connection misses it.
    if (isCurrent) await saved.save(profile).catch(() => undefined);
    return profile;
  };
}

export function createRemoteAuthRepository(
  client: ApiClient,
  saved: ProfileStorage,
): AuthRepository {
  const { send, session } = client;
  const loadProfile = profileLoader(client, saved);
  const tell = (refreshToken: string) => send(signOutRequest(refreshToken)).catch(() => undefined);
  return {
    hasSession: () => translated(() => session.isActive()),
    savedProfile: () => translated(() => saved.load()),
    loadProfile: () => translated(loadProfile),
    signIn: (credentials) =>
      translated(async () => {
        const pair = await send(signInRequest(credentials));
        try {
          // First, so that the new session is never next to the name of the person before.
          await saved.clear();
          await session.start(pair);
          return await loadProfile();
        } catch (error) {
          // The person needs to hear about this error, not about one while cleaning up.
          await session.end().catch(() => undefined);
          void tell(pair.refreshToken);
          throw error;
        }
      }),
    endSession: () =>
      translated(async () => {
        // When it cannot be read, the session still goes from this phone.
        const refreshToken = await session.refreshToken().catch(() => null);
        await session.end();
        return async () => {
          if (refreshToken !== null) await send(signOutRequest(refreshToken));
        };
      }),
  };
}
