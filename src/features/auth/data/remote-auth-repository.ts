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
  const tell = (refreshToken: string) => send(signOutRequest(refreshToken)).catch(() => undefined);
  return {
    hasSession: () => translated(() => session.isActive()),
    loadProfile: () => translated(() => send(profileRequest)),
    signIn: (credentials) =>
      translated(async () => {
        const pair = await send(signInRequest(credentials));
        try {
          await session.start(pair);
          return await send(profileRequest);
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
        try {
          await session.end();
        } catch (error) {
          if (refreshToken !== null) void tell(refreshToken);
          throw error;
        }
        return async () => {
          if (refreshToken !== null) await send(signOutRequest(refreshToken));
        };
      }),
  };
}
