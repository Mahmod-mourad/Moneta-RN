/** Why something that needs the server did not work. A screen turns each one into words. */
export type AppFailure =
  | 'unauthorized'
  | 'sessionExpired'
  | 'rateLimited'
  | 'offline'
  | 'timeout'
  | 'serverUnavailable'
  | 'notFound'
  | 'rejected'
  | 'unknown';

/** What a repository throws. `code` is the server's short word, for rules that depend on it. */
export class AppError extends Error {
  override readonly name = 'AppError';

  constructor(
    readonly failure: AppFailure,
    readonly code: string | null = null,
  ) {
    super(failure);
  }
}

/**
 * The failure in what a repository threw. A call that was cancelled is no failure, so it is
 * thrown again. Anything that is not an `AppError` is a fault in the layer below.
 */
export function failureIn(error: unknown): AppFailure {
  if (error instanceof Error && error.name === 'AbortError') throw error;
  return error instanceof AppError ? error.failure : 'unknown';
}
