import { failureIn, type AppFailure } from '@/core/app-error';

import type { SessionChange } from '../domain/session-state';
import type { AuthRepository } from './auth-repository';

type Restored =
  | (SessionChange & { readonly isFromPhone?: true })
  | { readonly type: 'failed'; readonly failure: AppFailure };

/** At launch, finds out whether the person is still signed in. */
export async function restoreSession(repository: AuthRepository): Promise<Restored> {
  try {
    if (!(await repository.hasSession())) return { type: 'noSession' };
    const saved = await repository.savedProfile();
    // Known already, so the app opens at once and without a connection. See ADR 010.
    if (saved !== null) return { type: 'signedIn', profile: saved, isFromPhone: true };
    return { type: 'signedIn', profile: await repository.loadProfile() };
  } catch (error) {
    const failure = failureIn(error);
    // After any other failure the session is still saved, so asking again can work.
    return failure === 'sessionExpired' ? { type: 'expired' } : { type: 'failed', failure };
  }
}
