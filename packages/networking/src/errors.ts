/** Why a call failed. Each kind is something the caller can decide what to do about. */
export type ApiFailure =
  /** The request could not be built: a bad path or header, or a body that is not allowed. */
  | { readonly kind: 'invalidRequest' }
  /** The server rejected the input (400 or 422). */
  | { readonly kind: 'validation'; readonly status: number; readonly code: string | null }
  /** The server did not accept the credentials: a 401 on a call without a session. */
  | { readonly kind: 'unauthorized' }
  /** The session ended and could not be renewed. The person has to sign in again. */
  | { readonly kind: 'sessionExpired' }
  | { readonly kind: 'forbidden'; readonly code: string | null }
  /** It does not exist, or it belongs to someone else. */
  | { readonly kind: 'notFound' }
  | { readonly kind: 'conflict'; readonly code: string | null }
  /** Too many requests. `retryAfterMs` is the server's hint, when it gave one. */
  | { readonly kind: 'rateLimited'; readonly retryAfterMs: number | null }
  | { readonly kind: 'server'; readonly status: number }
  /** A status this client has no meaning for, such as 405. */
  | { readonly kind: 'unexpectedStatus'; readonly status: number }
  /** The server answered well, but the body is not what the caller expected. `field` is a name. */
  | { readonly kind: 'decoding'; readonly field: string | null }
  /** The server did not answer in time. Whether it did what was asked is not known. */
  | { readonly kind: 'timeout' }
  /**
   * The server could not be reached. `fetch` gives one error for no connection, a wrong name and
   * a certificate that is not trusted, so they cannot be told apart here.
   */
  | { readonly kind: 'offline' }
  /** The phone did not read, keep or remove the tokens. Another try may work. */
  | { readonly kind: 'storage' };

/**
 * The only error the client throws, apart from `CancelledError`. It never holds the server's
 * message, the request or a token, so it is safe to log. `code` is the server's short word for
 * the problem, such as `insufficient_funds`.
 */
export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(readonly failure: ApiFailure) {
    super(failure.kind);
  }
}

/** The caller gave up on the call. That is no failure, so it is not an `ApiError`. */
export class CancelledError extends Error {
  // The name that `fetch` and other libraries use for the same thing.
  override readonly name = 'AbortError';

  constructor() {
    super('The call was cancelled');
  }
}
