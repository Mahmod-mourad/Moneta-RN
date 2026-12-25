import { ApiError } from './errors';
import type { Method } from './request';
import { retryAfterMs, type WireResponse } from './response';

/**
 * When a failed request is sent again. Only `GET`, `PUT` and `DELETE` are: a second `POST` could
 * do the same thing twice, such as pay twice.
 */
export interface RetryPolicy {
  /** How often a request is sent in total. 1 means never again. */
  readonly maxAttempts: number;
  /** The wait before the second attempt. It doubles each time. */
  readonly baseDelayMs: number;
  /**
   * The longest wait. When the server asks for a longer one, the request is not repeated and the
   * caller gets the failure.
   */
  readonly maxDelayMs: number;
  /** How many timeouts are worth another try. Each one costs the person the full wait. */
  readonly timeoutRetries: number;
}

export const DEFAULT_RETRY: RetryPolicy = {
  maxAttempts: 3,
  baseDelayMs: 300,
  maxDelayMs: 4000,
  timeoutRetries: 1,
};

export const isRepeatable = (method: Method): boolean =>
  method === 'GET' || method === 'PUT' || method === 'DELETE';

/** A failure that may pass by itself. `hintMs` is how long the server asked to wait. */
export type Trouble =
  | { readonly kind: 'answered'; readonly hintMs: number | null }
  | { readonly kind: 'offline' | 'timeout' };

const PASSING = new Set([429, 500, 502, 503, 504]);

export const troubleIn = (response: WireResponse): Trouble | null =>
  PASSING.has(response.status) ? { kind: 'answered', hintMs: retryAfterMs(response) } : null;

export function troubleOf(error: unknown): Trouble | null {
  if (!(error instanceof ApiError)) return null;
  const { kind } = error.failure;
  return kind === 'offline' || kind === 'timeout' ? { kind } : null;
}

export interface Tries {
  /** The number of the attempt that just failed, from 1. */
  readonly attempt: number;
  /** How many attempts timed out so far, this one included. */
  readonly timeouts: number;
}

/**
 * How long to wait before the next attempt, or `null` to stop. Without a hint the wait doubles
 * each time, and up to half of it is taken off at random (`random` is from 0 to 1), so that many
 * phones that failed together do not all come back together.
 */
export function waitBeforeNext(
  trouble: Trouble,
  tries: Tries,
  policy: RetryPolicy,
  random: number,
): number | null {
  if (tries.attempt >= policy.maxAttempts) return null;
  if (trouble.kind === 'timeout' && tries.timeouts > policy.timeoutRetries) return null;
  if (trouble.kind === 'answered' && trouble.hintMs !== null) {
    return trouble.hintMs <= policy.maxDelayMs ? trouble.hintMs : null;
  }
  const doubled = policy.baseDelayMs * 2 ** (tries.attempt - 1);
  return Math.min(doubled, policy.maxDelayMs) * (0.5 + 0.5 * random);
}
