import type { Money } from '@/core/money';

/** What the bank says about a transfer that it has. */
export interface TransferReceipt {
  readonly id: string;
  readonly status: 'pending' | 'completed' | 'failed';
  readonly amount: Money;
  readonly debit: Money;
  readonly fee: Money;
  readonly recipientName: string;
  readonly iban: string;
  readonly reference: string;
  readonly createdAt: Date;
}

/** Why the bank refused a transfer before any money moved. */
export type Refusal =
  | 'insufficientFunds'
  | 'invalidIban'
  | 'limitExceeded'
  | 'sameAccount'
  /** The price is gone, used, or for something else. Starting again helps. */
  | 'quoteUnusable'
  /** The signature is not one for this transfer. */
  | 'approvalInvalid'
  | 'other';
