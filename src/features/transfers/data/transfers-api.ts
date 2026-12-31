/** The requests of transfers, and what their answers have to look like. Nothing is ever guessed. */
import type { ApiRequest } from '@moneta/networking';
import { z } from 'zod';

import { CURRENCIES, type Currency, Money } from '@/core/money';

import type { Quote } from '../domain/quote';
import type { TransferReceipt } from '../domain/receipt';
import type { ValidTransfer } from '../domain/transfer-draft';
import type { ConfirmedTransfer } from '../domain/transfer-state';

const currency = z.enum(CURRENCIES);
const moment = z.iso.datetime({ offset: true }).transform((text) => new Date(text));
/** An amount that is not exact to two decimals is refused. */
const moneyIn = (text: string, code: Currency): Money => {
  const money = Money.parse(text, code);
  if (money === null || money.isNegative) throw new Error('An amount cannot be read exactly');
  return money;
};

const priceDto = {
  amount: z.string(),
  currency,
  debitAmount: z.string(),
  debitCurrency: currency,
  fee: z.string(),
};
const priceFrom = (dto: z.infer<z.ZodObject<typeof priceDto>>) => ({
  amount: moneyIn(dto.amount, dto.currency),
  debit: moneyIn(dto.debitAmount, dto.debitCurrency),
  fee: moneyIn(dto.fee, dto.debitCurrency),
});

const quoteDto = z.object({
  ...priceDto,
  // It goes into the bytes that are signed.
  id: z.string().regex(/^[!-~]{1,64}$/),
  fromAccountId: z.string(),
  rate: z
    .string()
    .regex(/^[0-9]{1,9}(\.[0-9]{1,9})?$/)
    .nullable(),
  expiresAt: moment,
});

/** A price for something else must never reach the review. */
function quoteFrom(asked: ValidTransfer, body: unknown): Quote {
  const dto = quoteDto.parse(body);
  const { id, fromAccountId, rate, expiresAt } = dto;
  const quote = { id, fromAccountId, rate, expiresAt, ...priceFrom(dto) };
  if (!quote.amount.equals(asked.amount) || fromAccountId !== asked.fromAccountId) {
    throw new Error('The price is for another transfer');
  }
  return quote;
}

const transferDto = z.object({
  ...priceDto,
  id: z.string().min(1),
  status: z.enum(['pending', 'completed', 'failed']),
  recipient: z.object({ name: z.string(), iban: z.string() }),
  reference: z.string(),
  createdAt: moment,
});

function receiptFrom(body: unknown): TransferReceipt {
  const dto = transferDto.parse(body);
  const { id, status, recipient, reference, createdAt } = dto;
  return {
    id,
    status,
    recipientName: recipient.name,
    iban: recipient.iban,
    reference,
    createdAt,
    ...priceFrom(dto),
  };
}

const amountBody = ({ fromAccountId, amount }: ValidTransfer) => ({
  fromAccountId,
  amount: amount.toDecimalString(),
  currency: amount.currency,
});

export const quoteRequest = (transfer: ValidTransfer): ApiRequest<Quote> => ({
  method: 'POST',
  path: ['transfer-quotes'],
  body: amountBody(transfer),
  parse: (body) => quoteFrom(transfer, body),
});

/** Shorter than for other calls: after it the app asks by key what became of the transfer. */
const SUBMIT_TIMEOUT_MS = 15_000;

/** The same transfer always makes the same request, also hours later. The bank compares them. */
export const submitRequest = (confirmed: ConfirmedTransfer): ApiRequest<TransferReceipt> => {
  const { review, idempotencyKey, approval } = confirmed;
  const { recipientName, iban, reference } = review.transfer;
  return {
    method: 'POST',
    path: ['transfers'],
    headers: { 'Idempotency-Key': idempotencyKey },
    timeoutMs: SUBMIT_TIMEOUT_MS,
    body: {
      quoteId: review.quote.id,
      ...amountBody(review.transfer),
      recipient: { name: recipientName, iban },
      reference,
      approval: { keyId: approval.keyId, signature: approval.signature },
    },
    parse: receiptFrom,
  };
};

export const byIdRequest = (id: string): ApiRequest<TransferReceipt> => ({
  method: 'GET',
  path: ['transfers', id],
  parse: receiptFrom,
});

const listDto = z.object({ items: z.array(z.unknown()).max(1) });

export const byKeyRequest = (idempotencyKey: string): ApiRequest<TransferReceipt | null> => ({
  method: 'GET',
  path: ['transfers'],
  query: { idempotencyKey },
  parse: (body) => {
    const [found] = listDto.parse(body).items;
    return found === undefined ? null : receiptFrom(found);
  },
});

const keyDto = z.object({ id: z.string().min(1) });

export const registerKeyRequest = (
  publicKey: string,
  password: string | null,
): ApiRequest<{ readonly keyId: string }> => ({
  method: 'POST',
  path: ['signing-keys'],
  body: { publicKey, ...(password === null ? {} : { password }) },
  parse: (body) => ({ keyId: keyDto.parse(body).id }),
});
