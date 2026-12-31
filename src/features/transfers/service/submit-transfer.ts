import type { TransferReceipt } from '../domain/receipt';
import { isSameMoment, provesAbsence } from '../domain/sent-transfer';
import type { ConfirmedTransfer } from '../domain/transfer-state';
import type { SentTransferStore, SubmitAnswer, TransfersBank, Visit } from './ports';

export type SubmitOutcome =
  | SubmitAnswer
  /** It could not be saved on the phone, so it was not sent. */
  | { readonly kind: 'notSaved' }
  /** Nobody can say any more whether it arrived. */
  | { readonly kind: 'lost' };

export type StatusCheck =
  | { readonly kind: 'found'; readonly receipt: TransferReceipt }
  | { readonly kind: 'notFound' }
  /** Not found either, but so late that the bank may have forgotten the key. */
  | { readonly kind: 'forgotten' }
  | { readonly kind: 'unavailable' };

/**
 * The first request may still be on its way to the bank, so "not sent" and a changed balance prove
 * nothing now: the first one could be what changed it. A refusal ends the question only when it is
 * true for both of them.
 */
function afterSecondSend(answer: SubmitAnswer): SubmitOutcome {
  switch (answer.kind) {
    case 'accepted':
      return answer;
    case 'rejected':
      // The price is gone. The first request may have used it.
      return answer.reason === 'quoteUnusable' ? { kind: 'lost' } : answer;
    case 'conflict':
      return answer.isQuoteExpired ? answer : { kind: 'unknown', because: 'rejected' };
    case 'notSent':
      return { kind: 'unknown', because: answer.failure };
    case 'unknown':
      return answer;
  }
}

/**
 * Sends a confirmed transfer, and settles "did it arrive?" when the answer is lost: it asks the
 * bank by key first, and sends the same request with the same key only when the bank never saw it.
 *
 * The transfer is saved before the first request and removed with the answer, so the question can
 * still be asked after the app was closed in between. See ADR 013.
 */
export class SubmitTransfer {
  constructor(
    private readonly bank: TransfersBank,
    private readonly sent: SentTransferStore,
    private readonly now: () => Date,
  ) {}

  send = async (confirmed: ConfirmedTransfer, visit: Visit): Promise<SubmitOutcome> => {
    const { review, idempotencyKey, approval } = confirmed;
    const { draft, quote } = review;
    const sentAt = this.now();
    try {
      this.sent.save(visit.personId, { draft, quote, idempotencyKey, approval, sentAt });
    } catch {
      return { kind: 'notSaved' };
    }
    return this.withoutAnswered(await this.sendFirst(confirmed, sentAt, visit), visit);
  };

  /** One question by key. Sends nothing. */
  check = async (confirmed: ConfirmedTransfer, visit: Visit): Promise<StatusCheck> => {
    const found = await this.lookUp(confirmed, visit);
    const isTooLate = found.kind === 'notFound' && !this.isAbsenceProven(confirmed, visit);
    const answer: StatusCheck = isTooLate ? { kind: 'forgotten' } : found;
    if (answer.kind === 'found' || answer.kind === 'forgotten') this.clear(visit);
    return answer;
  };

  /** The same request once more. Only after `check` found nothing. */
  resend = async (confirmed: ConfirmedTransfer, visit: Visit): Promise<SubmitOutcome> =>
    this.withoutAnswered(afterSecondSend(await this.bank.submit(confirmed, visit.signal)), visit);

  private async sendFirst(
    confirmed: ConfirmedTransfer,
    sentAt: Date,
    visit: Visit,
  ): Promise<SubmitOutcome> {
    const answer = await this.bank.submit(confirmed, visit.signal);
    if (answer.kind !== 'unknown') return answer;
    const found = await this.lookUp(confirmed, visit);
    if (found.kind === 'found') return { kind: 'accepted', receipt: found.receipt };
    if (found.kind !== 'notFound' || visit.signal.aborted) return answer;
    if (!isSameMoment(sentAt, this.now())) return answer;
    return afterSecondSend(await this.bank.submit(confirmed, visit.signal));
  }

  private async lookUp(confirmed: ConfirmedTransfer, visit: Visit): Promise<StatusCheck> {
    const { review, idempotencyKey } = confirmed;
    try {
      const receipt = await this.bank.byKey(idempotencyKey, visit.signal);
      if (receipt === null) return { kind: 'notFound' };
      // Anything but the transfer that the person confirmed is no answer.
      const isIt =
        receipt.amount.equals(review.transfer.amount) && receipt.iban === review.transfer.iban;
      return isIt ? { kind: 'found', receipt } : { kind: 'unavailable' };
    } catch {
      return { kind: 'unavailable' };
    }
  }

  private isAbsenceProven({ idempotencyKey }: ConfirmedTransfer, visit: Visit): boolean {
    try {
      const saved = this.sent.load(visit.personId);
      return saved?.idempotencyKey === idempotencyKey && provesAbsence(saved.sentAt, this.now());
    } catch {
      return false;
    }
  }

  private withoutAnswered(outcome: SubmitOutcome, visit: Visit): SubmitOutcome {
    if (outcome.kind !== 'unknown') this.clear(visit);
    return outcome;
  }

  /** After the visit the file may already hold a transfer of the next one. */
  private clear(visit: Visit): void {
    if (!visit.signal.aborted) this.sent.clear();
  }
}
