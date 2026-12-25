import type { ApiClient } from '@moneta/networking';

import { toAppError } from '@/api/to-app-error';

import type { AuthRepository } from '../service/auth-repository';
import { profileRequest, signInRequest, signOutRequest } from './auth-api';

async function translated<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw toAppError(error);
  }
}

export function createRemoteAuthRepository({ send, session }: ApiClient): AuthRepository {
  return {
    hasSession: () => translated(() => session.isActive()),
    loadProfile: () => translated(() => send(profileRequest)),
    signIn: (credentials) =>
      translated(async () => {
        await session.start(await send(signInRequest(credentials)));
        try {
          return await send(profileRequest);
        } catch (error) {
          // The person needs to hear about this error, not about one while cleaning up.
          await session.end().catch(() => undefined);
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
