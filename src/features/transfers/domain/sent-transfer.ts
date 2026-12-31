import type { Quote } from './quote';
import type { TransferDraft } from './transfer-draft';

/** The person's yes to one exact transfer, signed by a key that never leaves the phone. */
export interface Approval {
  readonly keyId: string;
  readonly signature: string;
}

/**
 * A transfer that was sent, or was about to be, and has no answer yet. It outlives the app. Without
 * its key nobody could ask whether it arrived, and sending again would be a second transfer.
 */
export interface SentTransfer {
  readonly draft: TransferDraft;
  readonly quote: Quote;
  readonly idempotencyKey: string;
  readonly approval: Approval;
  readonly sentAt: Date;
}

/**
 * For how long "never seen" proves that there is no transfer. Banks forget old keys, most of them
 * after 24 hours. The hour in between is for a clock that is a little off.
 */
export const KEY_LIFETIME_MS = 23 * 60 * 60 * 1000;

/**
 * For how long the app may send again by itself. Longer means that it was asleep in between, and
 * then the person decides.
 */
const SAME_MOMENT_MS = 2 * 60 * 1000;

/** A time in the future means that the clock was changed, and then nobody knows how old it is. */
export function provesAbsence(sentAt: Date, now: Date): boolean {
  return isWithin(KEY_LIFETIME_MS, sentAt, now);
}

export function isSameMoment(sentAt: Date, now: Date): boolean {
  return isWithin(SAME_MOMENT_MS, sentAt, now);
}

function isWithin(limitMs: number, sentAt: Date, now: Date): boolean {
  const age = now.getTime() - sentAt.getTime();
  return age >= 0 && age <= limitMs;
}
