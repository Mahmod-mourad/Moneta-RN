import type { AppFailure } from '@/core/app-error';

import type { CredentialsProblem } from '../domain/credentials';

// Written out, not built from parts, so that the locale check sees every key.
export const PROBLEM_TEXT = {
  emptyEmail: 'auth.problem.emptyEmail',
  invalidEmail: 'auth.problem.invalidEmail',
  emptyPassword: 'auth.problem.emptyPassword',
  passwordTooLong: 'auth.problem.passwordTooLong',
} as const satisfies Record<CredentialsProblem, string>;

export const FAILURE_TEXT = {
  unauthorized: 'auth.failure.unauthorized',
  rateLimited: 'auth.failure.rateLimited',
  offline: 'auth.failure.offline',
  timeout: 'auth.failure.timeout',
  serverUnavailable: 'auth.failure.serverUnavailable',
  sessionExpired: 'auth.signIn.expired',
  notFound: 'auth.failure.unknown',
  rejected: 'auth.failure.unknown',
  unknown: 'auth.failure.unknown',
} as const satisfies Record<AppFailure, string>;
