import type { TransferReview } from './quote';

/** Names the format, so that a later one can never be mistaken for this one. */
const FORMAT = 'moneta-transfer-v1';
/** Printable ASCII without a space. A line break inside a field would make two transfers look alike. */
const FIELD = /^[!-~]+$/;

/**
 * The exact bytes that the person approves: seven lines, joined by "\n". The bank builds the same
 * lines from the request that it gets, so a changed amount or recipient does not fit the signature.
 * The recipient's name and the reference are not part of it. See ADR 015.
 */
export function signingPayload(review: TransferReview, idempotencyKey: string): string {
  const { transfer, quote } = review;
  const fields = [
    FORMAT,
    quote.id,
    transfer.fromAccountId,
    transfer.amount.toDecimalString(),
    transfer.amount.currency,
    transfer.iban,
    idempotencyKey,
  ];
  if (!fields.every((field) => FIELD.test(field))) {
    throw new Error('A field of the transfer cannot be signed');
  }
  return fields.join('\n');
}
