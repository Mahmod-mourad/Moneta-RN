import type { Money } from '@/core/money';

import type { TransferDraft, ValidTransfer } from './transfer-draft';

/** The bank's price for one transfer. It counts once, for a few minutes, and only while the balance stays. */
export interface Quote {
  readonly id: string;
  readonly fromAccountId: string;
  /** What the recipient gets. */
  readonly amount: Money;
  /** What one unit of `amount` costs in the currency of the account. Null when both are the same. */
  readonly rate: string | null;
  readonly fee: Money;
  /** What leaves the account, with the fee. */
  readonly debit: Money;
  readonly expiresAt: Date;
}

/** What the person sees before they confirm. */
export interface TransferReview {
  readonly draft: TransferDraft;
  readonly transfer: ValidTransfer;
  readonly quote: Quote;
}
