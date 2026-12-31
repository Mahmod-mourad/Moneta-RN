/** For tests: one transfer in each shape that it takes. */
import { Money } from '@/core/money';

import type { TransferReview } from './quote';
import type { TransferReceipt } from './receipt';
import type { Approval, SentTransfer } from './sent-transfer';
import type { TransferDraft } from './transfer-draft';
import { checkTransfer } from './transfer-rules';
import type { ConfirmedTransfer } from './transfer-state';
import { transition } from './transition';

export const KEY = '00000000-0000-4000-8000-000000000001';
export const MOMENT = new Date('2026-12-31T10:00:00Z');
export const APPROVAL: Approval = { keyId: 'key_1', signature: 'c2lnbmF0dXJl' };
const SAM = 'DE84370400440000000003';

export const testDraft = (changes: Partial<TransferDraft> = {}): TransferDraft => ({
  fromAccountId: 'acc_main',
  amountText: '25.00',
  currency: 'EUR',
  recipientName: 'Sam Weber',
  ibanText: SAM,
  reference: 'Rent',
  ...changes,
});

export function testReview(draft = testDraft(), quoteId = 'qt_00001'): TransferReview {
  const checked = checkTransfer(draft);
  if ('issues' in checked) throw new Error('A test needs a draft that passes the rules');
  const { transfer } = checked;
  const quote = {
    id: quoteId,
    fromAccountId: transfer.fromAccountId,
    amount: transfer.amount,
    rate: null,
    fee: Money.of(0n, 'EUR'),
    debit: Money.of(transfer.amount.minorUnits, 'EUR'),
    expiresAt: new Date(MOMENT.getTime() + 300_000),
  };
  return { draft, transfer, quote };
}

export function testConfirmed(review = testReview()): ConfirmedTransfer {
  const next = transition(
    { status: 'awaitingAuth', review },
    {
      type: 'ownerConfirmed',
      quoteId: review.quote.id,
      idempotencyKey: KEY,
      approval: APPROVAL,
    },
  );
  if (next?.status !== 'submitting') throw new Error('The machine did not confirm it');
  return next.confirmed;
}

export const testReceipt = (
  status: TransferReceipt['status'] = 'pending',
  changes: Partial<TransferReceipt> = {},
): TransferReceipt => ({
  id: 'trf_00001',
  status,
  amount: Money.of(2500n, 'EUR'),
  debit: Money.of(2500n, 'EUR'),
  fee: Money.of(0n, 'EUR'),
  recipientName: 'Sam Weber',
  iban: SAM,
  reference: 'Rent',
  createdAt: MOMENT,
  ...changes,
});

export function testSent(review = testReview(), sentAt = MOMENT): SentTransfer {
  const { draft, quote } = review;
  return { draft, quote, idempotencyKey: KEY, approval: APPROVAL, sentAt };
}
