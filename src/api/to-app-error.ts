import { ApiError, type ApiFailure } from '@moneta/networking';

import { AppError, type AppFailure } from '@/core/app-error';

const FAILURES: Readonly<Record<ApiFailure['kind'], AppFailure>> = {
  unauthorized: 'unauthorized',
  sessionExpired: 'sessionExpired',
  rateLimited: 'rateLimited',
  offline: 'offline',
  timeout: 'timeout',
  server: 'serverUnavailable',
  notFound: 'notFound',
  validation: 'rejected',
  forbidden: 'rejected',
  conflict: 'rejected',
  // Faults of the app or of the server. A person can do nothing about them.
  invalidRequest: 'unknown',
  unexpectedStatus: 'unknown',
  decoding: 'unknown',
  storage: 'unknown',
};

/** Translates what the API client threw. Repositories use it, so nothing above them knows HTTP. */
export function toAppError(error: unknown): unknown {
  if (!(error instanceof ApiError)) return error;
  const { failure } = error;
  return new AppError(FAILURES[failure.kind], 'code' in failure ? failure.code : null);
}

/** Runs the work of a repository, and rejects with an `AppError` when it fails. */
export async function translated<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw toAppError(error);
  }
}
