import { z } from 'zod';

import { CURRENCIES, type Currency, Money } from '@/core/money';

import type { SentTransfer } from '../domain/sent-transfer';
import type { SentTransferStore } from '../service/ports';

/** A small file with one text in it, apart from the saved copy of what the bank knows. */
export interface SentTransferFile {
  /** `null` when there is none. Throws when it cannot be read. */
  read: () => string | null;
  /** Throws when it is not safely on the disk. */
  write: (text: string) => void;
  remove: () => void;
}

const currency = z.enum(CURRENCIES);
const money = z
  .object({ text: z.string(), currency })
  .transform(({ text, currency: code }, context) => {
    const read = Money.parse(text, code);
    if (read !== null) return read;
    context.addIssue('An amount cannot be read');
    return z.NEVER;
  });
const moment = z.iso.datetime().transform((text) => new Date(text));

const savedForm = z.object({
  v: z.literal(1),
  personId: z.string().min(1),
  sentAt: moment,
  idempotencyKey: z.string().min(16),
  approval: z.object({ keyId: z.string(), signature: z.string() }),
  draft: z.object({
    fromAccountId: z.string(),
    amountText: z.string(),
    currency,
    recipientName: z.string(),
    ibanText: z.string(),
    reference: z.string(),
  }),
  quote: z.object({
    id: z.string(),
    fromAccountId: z.string(),
    amount: money,
    rate: z.string().nullable(),
    fee: money,
    debit: money,
    expiresAt: moment,
  }),
});

const plainMoney = (value: Money): { text: string; currency: Currency } => ({
  text: value.toDecimalString(),
  currency: value.currency,
});

function textFor(personId: string, { quote, ...sent }: SentTransfer): string {
  const { amount, fee, debit } = quote;
  const price = { amount: plainMoney(amount), fee: plainMoney(fee), debit: plainMoney(debit) };
  return JSON.stringify({ v: 1, personId, ...sent, quote: { ...quote, ...price } });
}

/**
 * A transfer without an answer is the one thing on this phone that the bank may not know. So it is
 * not in the person's database, which may be thrown away and filled again. See ADR 013.
 */
export function createSentTransferStore(file: SentTransferFile): SentTransferStore {
  return {
    save: (personId, sent) => {
      file.write(textFor(personId, sent));
    },
    load: (personId) => {
      const text = file.read();
      if (text === null) return null;
      const saved = savedForm.parse(JSON.parse(text));
      if (saved.personId === personId) return saved;
      file.remove();
      return null;
    },
    clear: file.remove,
  };
}
