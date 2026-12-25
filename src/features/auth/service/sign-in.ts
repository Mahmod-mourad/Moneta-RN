import { failureIn, type AppFailure } from '@/core/app-error';

import { checkCredentials, type CredentialsProblem } from '../domain/credentials';
import type { Profile } from '../domain/session-state';
import type { AuthRepository } from './auth-repository';

export type SignInResult =
  | { readonly type: 'signedIn'; readonly profile: Profile }
  /** Nothing was sent. */
  | { readonly type: 'invalid'; readonly problem: CredentialsProblem }
  /** `unauthorized` means a wrong email or password. */
  | { readonly type: 'failed'; readonly failure: AppFailure };

export async function signIn(
  repository: AuthRepository,
  email: string,
  password: string,
): Promise<SignInResult> {
  const credentials = checkCredentials(email, password);
  if (typeof credentials === 'string') return { type: 'invalid', problem: credentials };
  try {
    return { type: 'signedIn', profile: await repository.signIn(credentials) };
  } catch (error) {
    return { type: 'failed', failure: failureIn(error) };
  }
}
