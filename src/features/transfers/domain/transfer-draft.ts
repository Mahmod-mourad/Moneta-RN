import type { Currency, Money } from '@/core/money';

/** The form exactly as it was typed, so that going back to it loses nothing. */
export interface TransferDraft {
  readonly fromAccountId: string;
  readonly amountText: string;
  readonly currency: Currency;
  readonly recipientName: string;
  readonly ibanText: string;
  readonly reference: string;
}

export const emptyDraft = (fromAccountId: string, currency: Currency): TransferDraft => ({
  fromAccountId,
  amountText: '',
  currency,
  recipientName: '',
  ibanText: '',
  reference: '',
});

/** What the draft means, once it passed the rules. */
export interface ValidTransfer {
  readonly fromAccountId: string;
  readonly amount: Money;
  readonly recipientName: string;
  readonly iban: string;
  readonly reference: string;
}
