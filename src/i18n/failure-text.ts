import type { AppFailure } from '@/core/app-error';

/** What went wrong, in words. Written out, so that the locale check sees every key. */
export const FAILURE_TEXT = {
  unauthorized: 'failure.unknown',
  sessionExpired: 'failure.unknown',
  rateLimited: 'failure.rateLimited',
  offline: 'failure.offline',
  timeout: 'failure.timeout',
  serverUnavailable: 'failure.serverUnavailable',
  notFound: 'failure.unknown',
  rejected: 'failure.unknown',
  unknown: 'failure.unknown',
} as const satisfies Record<AppFailure, string>;
