import type { TransferReview } from './quote';
import type { Refusal, TransferReceipt } from './receipt';
import type { Approval, SentTransfer } from './sent-transfer';
import type { TransferDraft } from './transfer-draft';

declare const madeByTheMachine: unique symbol;

/**
 * A transfer that the person approved, tied to the review that they saw. Only `transition` makes
 * one, and the sending code takes nothing else, so nothing can be sent without an approval.
 */
export interface ConfirmedTransfer {
  readonly review: TransferReview;
  readonly idempotencyKey: string;
  readonly approval: Approval;
  readonly [madeByTheMachine]: true;
}

/** Why the form is shown again although nobody asked for it. */
export type DraftNotice =
  | 'balanceChanged'
  /** Nobody can say any more what became of the last transfer. */
  | 'checkTransactions';

export type TransferFailure =
  /** Refused before money moved. What was typed is kept, so it can be corrected. */
  | { readonly kind: 'rejected'; readonly reason: Refusal; readonly draft: TransferDraft }
  /** Accepted first and turned down later. The money is booked back. */
  | { readonly kind: 'declined'; readonly receipt: TransferReceipt };

/**
 * Where one transfer is. Before `submitting` the bank knows nothing of it. From `pending` on the
 * bank has it. `outcomeUnknown` lies between: it was sent, and nobody knows whether it arrived.
 */
export type TransferState =
  | { readonly status: 'draft'; readonly draft: TransferDraft; readonly notice: DraftNotice | null }
  | { readonly status: 'awaitingAuth'; readonly review: TransferReview }
  | { readonly status: 'submitting'; readonly confirmed: ConfirmedTransfer }
  | { readonly status: 'outcomeUnknown'; readonly confirmed: ConfirmedTransfer }
  | { readonly status: 'pending'; readonly receipt: TransferReceipt }
  | { readonly status: 'completed'; readonly receipt: TransferReceipt }
  | { readonly status: 'failed'; readonly failure: TransferFailure }
  | { readonly status: 'cancelled' };

export type TransferEvent =
  /** Found on the phone at the start: sent earlier, and never answered. */
  | { readonly type: 'restored'; readonly sent: SentTransfer }
  /** The draft passed the rules and has a price. */
  | { readonly type: 'reviewed'; readonly review: TransferReview }
  /** A field changed, or the person went back from the review. Any approval is gone. */
  | { readonly type: 'edited'; readonly draft: TransferDraft }
  /** The person approved the price with this id. */
  | {
      readonly type: 'ownerConfirmed';
      readonly quoteId: string;
      readonly idempotencyKey: string;
      readonly approval: Approval;
    }
  | { readonly type: 'accepted'; readonly receipt: TransferReceipt }
  | { readonly type: 'rejected'; readonly reason: Refusal }
  /** The price does not count any more. With a new one the person has to look and confirm again. */
  | { readonly type: 'conflicted'; readonly review: TransferReview | null }
  | { readonly type: 'outcomeUnknown' }
  /** The request surely never reached the bank. */
  | { readonly type: 'notSent' }
  /** The bank has nothing for the key, so the same request goes out again. */
  | { readonly type: 'resent' }
  /** The bank has nothing for the key, but after so long that proves nothing. */
  | { readonly type: 'forgotten' }
  /** News about a transfer that the bank has. */
  | { readonly type: 'settled'; readonly receipt: TransferReceipt }
  | { readonly type: 'cancelled' }
  /** After a refusal, back to the form with what was typed. */
  | { readonly type: 'backToDraft' }
  | { readonly type: 'startedOver'; readonly draft: TransferDraft };
