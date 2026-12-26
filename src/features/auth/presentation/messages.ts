import type { AppFailure } from '@/core/app-error';
import { FAILURE_TEXT } from '@/i18n/failure-text';

import type { CredentialsProblem } from '../domain/credentials';

// Written out, not built from parts, so that the locale check sees every key.
export const PROBLEM_TEXT = {
  emptyEmail: 'auth.problem.emptyEmail',
  invalidEmail: 'auth.problem.invalidEmail',
  emptyPassword: 'auth.problem.emptyPassword',
  passwordTooLong: 'auth.problem.passwordTooLong',
} as const satisfies Record<CredentialsProblem, string>;

/** Without the right password the server says no, which means something else on other screens. */
export const SIGN_IN_FAILURE_TEXT = {
  ...FAILURE_TEXT,
  unauthorized: 'auth.problem.wrongCredentials',
  sessionExpired: 'auth.signIn.expired',
} as const satisfies Record<AppFailure, string>;
