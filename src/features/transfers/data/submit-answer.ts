/** Sorts what went wrong with sending money into the one thing that matters: may it exist anyway? */
import { ApiError, type ApiFailure } from '@moneta/networking';

import { toAppError } from '@/api/to-app-error';
import { failureIn } from '@/core/app-error';

import type { Refusal } from '../domain/receipt';
import type { SubmitAnswer } from '../service/ports';

const REFUSALS: Readonly<Record<string, Refusal>> = {
  insufficient_funds: 'insufficientFunds',
  invalid_iban: 'invalidIban',
  limit_exceeded: 'limitExceeded',
  same_account: 'sameAccount',
  quote_mismatch: 'quoteUnusable',
  idempotency_key_reused: 'quoteUnusable',
  signature_invalid: 'approvalInvalid',
};

/** The bank looks at these before it does anything, or the request never left the phone. */
const NOT_SENT: ReadonlySet<ApiFailure['kind']> = new Set([
  'invalidRequest',
  'unauthorized',
  'sessionExpired',
  'rateLimited',
  'storage',
]);

/**
 * Only a clear refusal and what surely was not sent have an answer of their own. A timeout, a
 * dropped line, a 5xx, an answer that cannot be read and a call that was given up do not: the
 * money may have moved. So does everything that is added later and forgotten here.
 */
export function answerFor(error: unknown): SubmitAnswer {
  if (!(error instanceof ApiError)) return { kind: 'unknown', because: 'unknown' };
  const { failure } = error;
  if (failure.kind === 'validation' || failure.kind === 'forbidden') {
    return { kind: 'rejected', reason: REFUSALS[failure.code ?? ''] ?? 'other' };
  }
  if (failure.kind === 'notFound') return { kind: 'rejected', reason: 'quoteUnusable' };
  if (failure.kind === 'conflict') {
    return { kind: 'conflict', isQuoteExpired: failure.code === 'quote_expired' };
  }
  const why = failureIn(toAppError(error));
  if (NOT_SENT.has(failure.kind)) return { kind: 'notSent', failure: why };
  return { kind: 'unknown', because: why };
}
