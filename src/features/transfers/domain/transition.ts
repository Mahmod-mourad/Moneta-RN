import type { TransferReview } from './quote';
import type { TransferReceipt } from './receipt';
import type { Approval, SentTransfer } from './sent-transfer';
import { checkTransfer } from './transfer-rules';
import type { ConfirmedTransfer, TransferEvent, TransferState } from './transfer-state';

type In<S extends TransferState['status']> = Extract<TransferState, { status: S }>;

/** The only place that makes one. */
const confirmedTransfer = (review: TransferReview, idempotencyKey: string, approval: Approval) =>
  ({ review, idempotencyKey, approval }) as ConfirmedTransfer;

/** Null when what was saved does not pass the rules, or its price is for another transfer. */
function restored({ draft, quote, idempotencyKey, approval }: SentTransfer): TransferState | null {
  const checked = checkTransfer(draft);
  if ('issues' in checked) return null;
  const { transfer } = checked;
  const isItsPrice =
    quote.amount.equals(transfer.amount) && quote.fromAccountId === transfer.fromAccountId;
  if (!isItsPrice) return null;
  const review = { draft, transfer, quote };
  // Never `submitting`: only the person may have it sent again.
  return {
    status: 'outcomeUnknown',
    confirmed: confirmedTransfer(review, idempotencyKey, approval),
  };
}

function known(receipt: TransferReceipt): TransferState {
  if (receipt.status === 'failed')
    return { status: 'failed', failure: { kind: 'declined', receipt } };
  return { status: receipt.status, receipt };
}

function fromDraft(event: TransferEvent): TransferState | null {
  switch (event.type) {
    case 'reviewed':
      return { status: 'awaitingAuth', review: event.review };
    case 'restored':
      return restored(event.sent);
    case 'edited':
      return { status: 'draft', draft: event.draft, notice: null };
    case 'cancelled':
      return { status: 'cancelled' };
    default:
      return null;
  }
}

function fromAwaitingAuth(
  { review }: In<'awaitingAuth'>,
  event: TransferEvent,
): TransferState | null {
  switch (event.type) {
    case 'ownerConfirmed':
      // A yes to an older price says nothing about this one.
      if (event.quoteId !== review.quote.id) return null;
      return {
        status: 'submitting',
        confirmed: confirmedTransfer(review, event.idempotencyKey, event.approval),
      };
    case 'edited':
      return { status: 'draft', draft: event.draft, notice: null };
    case 'cancelled':
      return { status: 'cancelled' };
    default:
      return null;
  }
}

function fromSubmitting(
  { confirmed }: In<'submitting'>,
  event: TransferEvent,
): TransferState | null {
  const { review } = confirmed;
  switch (event.type) {
    case 'accepted':
      return known(event.receipt);
    case 'rejected':
      return {
        status: 'failed',
        failure: { kind: 'rejected', reason: event.reason, draft: review.draft },
      };
    case 'conflicted':
      if (event.review !== null) return { status: 'awaitingAuth', review: event.review };
      return { status: 'draft', draft: review.draft, notice: 'balanceChanged' };
    case 'outcomeUnknown':
      return { status: 'outcomeUnknown', confirmed };
    case 'notSent':
      return { status: 'awaitingAuth', review };
    default:
      return null;
  }
}

function fromOutcomeUnknown(
  { confirmed }: In<'outcomeUnknown'>,
  event: TransferEvent,
): TransferState | null {
  switch (event.type) {
    case 'accepted':
      return known(event.receipt);
    case 'resent':
      return { status: 'submitting', confirmed };
    case 'forgotten':
      return { status: 'draft', draft: confirmed.review.draft, notice: 'checkTransactions' };
    default:
      return null;
  }
}

function fromPending({ receipt }: In<'pending'>, event: TransferEvent): TransferState | null {
  if (event.type === 'settled' && event.receipt.id === receipt.id) return known(event.receipt);
  // The bank has it and will settle it. Nobody has to wait for that.
  return fromFinished(event);
}

function fromFinished(event: TransferEvent): TransferState | null {
  if (event.type !== 'startedOver') return null;
  return { status: 'draft', draft: event.draft, notice: null };
}

function fromFailed({ failure }: In<'failed'>, event: TransferEvent): TransferState | null {
  if (event.type === 'backToDraft' && failure.kind === 'rejected') {
    return { status: 'draft', draft: failure.draft, notice: null };
  }
  return fromFinished(event);
}

/**
 * The next state, or null when the event does not fit. Each state has a function of its own, so
 * what may happen next can be read from top to bottom, and everything else is refused.
 */
export function transition(state: TransferState, event: TransferEvent): TransferState | null {
  switch (state.status) {
    case 'draft':
      return fromDraft(event);
    case 'awaitingAuth':
      return fromAwaitingAuth(state, event);
    case 'submitting':
      return fromSubmitting(state, event);
    case 'outcomeUnknown':
      return fromOutcomeUnknown(state, event);
    case 'pending':
      return fromPending(state, event);
    case 'failed':
      return fromFailed(state, event);
    case 'completed':
    case 'cancelled':
      return fromFinished(event);
  }
}
