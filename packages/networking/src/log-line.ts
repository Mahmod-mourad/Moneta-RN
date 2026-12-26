import { ApiError, CancelledError } from './errors';
import type { WireRequest } from './request';

/**
 * What may be written down about one request. It is built from a list of what is allowed, so
 * headers, bodies, tokens and the query cannot end up in a log by accident.
 */
export interface LogLine {
  readonly id: string;
  readonly method: string;
  readonly path: string;
  /** 1 for the first try, 2 for the first repeat. */
  readonly attempt: number;
  readonly ms: number;
  /** The status, or why there was none. */
  readonly outcome: string;
}

export function outcomeOf(result: { status: number } | { error: unknown }): string {
  if ('status' in result) return String(result.status);
  if (result.error instanceof ApiError) {
    const { failure } = result.error;
    return failure.kind === 'decoding'
      ? `does not fit: ${failure.field ?? 'the whole answer'}`
      : failure.kind;
  }
  return result.error instanceof CancelledError ? 'cancelled' : 'other';
}

export function logLine(
  request: WireRequest,
  rest: Pick<LogLine, 'attempt' | 'ms' | 'outcome'>,
): LogLine {
  return { id: request.id, method: request.method, path: request.path, ...rest };
}
