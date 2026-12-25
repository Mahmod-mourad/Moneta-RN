import type { AuthRepository } from './auth-repository';

/**
 * Ends the session on this phone first, and then tells the server without waiting. A server that
 * is slow or away must not keep a person signed in.
 */
export async function logOut(repository: AuthRepository): Promise<'loggedOut' | 'failed'> {
  try {
    const tellServer = await repository.endSession();
    // When this fails, the session ends on the server when it runs out.
    tellServer().catch(() => undefined);
    return 'loggedOut';
  } catch {
    return 'failed';
  }
}
