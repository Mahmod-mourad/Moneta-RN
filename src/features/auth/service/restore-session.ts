import { failureIn, type AppFailure } from '@/core/app-error';

import type { SessionChange } from '../domain/session-state';
import type { AuthRepository } from './auth-repository';

/** At launch, finds out whether the person is still signed in. */
export async function restoreSession(
  repository: AuthRepository,
): Promise<SessionChange | { readonly type: 'failed'; readonly failure: AppFailure }> {
  try {
    if (!(await repository.hasSession())) return { type: 'noSession' };
    return { type: 'signedIn', profile: await repository.loadProfile() };
  } catch (error) {
    const failure = failureIn(error);
    // After any other failure the session is still saved, so asking again can work.
    return failure === 'sessionExpired' ? { type: 'expired' } : { type: 'failed', failure };
  }
}
