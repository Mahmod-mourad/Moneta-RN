import { ApiError, type ApiFailure, type ApiRequest, CancelledError } from '@moneta/networking';

import { AppError, type AppFailure } from '@/core/app-error';

import { KEY, testConfirmed, testDraft, testReceipt, testReview } from '../domain/test-transfer';
import type { SubmitAnswer } from '../service/ports';
import { createRemoteTransfersBank } from './remote-transfers-bank';

const { signal } = new AbortController();
const { transfer, quote } = testReview();

const QUOTE = {
  id: 'qt_00001',
  fromAccountId: 'acc_main',
  amount: '25.00',
  currency: 'EUR',
  rate: null,
  fee: '0.00',
  debitAmount: '25.00',
  debitCurrency: 'EUR',
  expiresAt: '2026-12-31T10:05:00.000Z',
};
const TRANSFER = {
  id: 'trf_00001',
  status: 'pending',
  fromAccountId: 'acc_main',
  amount: '25.00',
  currency: 'EUR',
  debitAmount: '25.00',
  debitCurrency: 'EUR',
  fee: '0.00',
  rate: null,
  recipient: { name: 'Sam Weber', iban: transfer.iban },
  reference: 'Rent',
  createdAt: '2026-12-31T10:00:00.000Z',
  updatedAt: '2026-12-31T10:00:00.000Z',
};

/** The bank gives this body, or this error. */
function bankWith(answer: unknown) {
  const requests: ApiRequest<unknown>[] = [];
  const bank = createRemoteTransfersBank(<T>(request: ApiRequest<T>) => {
    requests.push(request);
    if (answer instanceof Error) return Promise.reject(answer);
    try {
      return Promise.resolve(request.parse(answer));
    } catch {
      return Promise.reject(new ApiError({ kind: 'decoding', field: null }));
    }
  });
  return { bank, requests };
}

const failsWith = (failure: ApiFailure) => bankWith(new ApiError(failure));

it('asks for a price, and reads it exactly', async () => {
  const { bank, requests } = bankWith(QUOTE);
  expect(await bank.quote(transfer, signal)).toEqual(quote);
  expect(requests[0]).toMatchObject({
    method: 'POST',
    path: ['transfer-quotes'],
    body: { fromAccountId: 'acc_main', amount: '25.00', currency: 'EUR' },
  });
});

it.each([
  ['another amount', { amount: '26.00' }],
  ['another currency', { currency: 'USD' }],
  ['another account', { fromAccountId: 'acc_other' }],
  ['an amount that is not exact', { debitAmount: '25.001' }],
  ['a negative fee', { fee: '-1.00' }],
  ['an unknown currency', { debitCurrency: 'XXX' }],
  ['an id that cannot be signed', { id: 'qt\n1' }],
  ['a rate that is no number', { rate: '1.2.3' }],
])('refuses a price with %s', async (_what, change) => {
  const { bank } = bankWith({ ...QUOTE, ...change });
  await expect(bank.quote(transfer, signal)).rejects.toEqual(new AppError('unknown'));
});

it('sends the transfer with its key, its price and its approval', async () => {
  const { bank, requests } = bankWith(TRANSFER);
  const answer = await bank.submit(testConfirmed(), signal);
  expect(answer).toEqual({ kind: 'accepted', receipt: testReceipt() });
  expect(requests[0]).toMatchObject({
    method: 'POST',
    path: ['transfers'],
    headers: { 'Idempotency-Key': KEY },
    timeoutMs: 15_000,
    body: {
      quoteId: 'qt_00001',
      fromAccountId: 'acc_main',
      amount: '25.00',
      currency: 'EUR',
      recipient: { name: 'Sam Weber', iban: 'DE84370400440000000003' },
      reference: 'Rent',
      approval: { keyId: 'key_1', signature: 'c2lnbmF0dXJl' },
    },
  });
});

const refused = (reason: string) => ({ kind: 'rejected', reason }) as SubmitAnswer;
const unknown = (because: AppFailure): SubmitAnswer => ({ kind: 'unknown', because });
const code = (word: string | null): ApiFailure => ({ kind: 'validation', status: 422, code: word });

it.each<[ApiFailure, SubmitAnswer]>([
  [code('insufficient_funds'), refused('insufficientFunds')],
  [code('invalid_iban'), refused('invalidIban')],
  [code('limit_exceeded'), refused('limitExceeded')],
  [code('same_account'), refused('sameAccount')],
  [code('quote_mismatch'), refused('quoteUnusable')],
  [code('signature_invalid'), refused('approvalInvalid')],
  [code(null), refused('other')],
  [{ kind: 'forbidden', code: null }, refused('other')],
  [{ kind: 'notFound' }, refused('quoteUnusable')],
  [
    { kind: 'conflict', code: 'quote_expired' },
    { kind: 'conflict', isQuoteExpired: true },
  ],
  [
    { kind: 'conflict', code: 'balance_changed' },
    { kind: 'conflict', isQuoteExpired: false },
  ],
  [{ kind: 'sessionExpired' }, { kind: 'notSent', failure: 'sessionExpired' }],
  [{ kind: 'unauthorized' }, { kind: 'notSent', failure: 'unauthorized' }],
  [
    { kind: 'rateLimited', retryAfterMs: null },
    { kind: 'notSent', failure: 'rateLimited' },
  ],
  [{ kind: 'invalidRequest' }, { kind: 'notSent', failure: 'unknown' }],
  [{ kind: 'storage' }, { kind: 'notSent', failure: 'unknown' }],
  [{ kind: 'server', status: 500 }, unknown('serverUnavailable')],
  [{ kind: 'timeout' }, unknown('timeout')],
  [{ kind: 'offline' }, unknown('offline')],
  [{ kind: 'decoding', field: null }, unknown('unknown')],
  [{ kind: 'unexpectedStatus', status: 418 }, unknown('unknown')],
])('after sending, %j means %j', async (failure, answer) => {
  expect(await failsWith(failure).bank.submit(testConfirmed(), signal)).toEqual(answer);
});

it('knows nothing after a call that was given up, or an answer that cannot be read', async () => {
  const submit = (answer: unknown) => bankWith(answer).bank.submit(testConfirmed(), signal);
  expect(await submit(new CancelledError())).toEqual(unknown('unknown'));
  expect(await submit({ ...TRANSFER, status: 'maybe' })).toEqual(unknown('unknown'));
  expect(await submit({ ...TRANSFER, amount: 'much' })).toEqual(unknown('unknown'));
  expect(await submit(undefined)).toEqual(unknown('unknown'));
});

it('finds a transfer by its id and by its key', async () => {
  const byId = bankWith(TRANSFER);
  expect(await byId.bank.byId('trf_00001', signal)).toEqual(testReceipt());
  expect(byId.requests[0]?.path).toEqual(['transfers', 'trf_00001']);
  const byKey = bankWith({ items: [TRANSFER] });
  expect(await byKey.bank.byKey(KEY, signal)).toEqual(testReceipt());
  expect(byKey.requests[0]).toMatchObject({ path: ['transfers'], query: { idempotencyKey: KEY } });
  expect(await bankWith({ items: [] }).bank.byKey(KEY, signal)).toBeNull();
  const strange = bankWith({ items: [TRANSFER, TRANSFER] });
  await expect(strange.bank.byKey(KEY, signal)).rejects.toEqual(new AppError('unknown'));
});

describe('the key of this phone', () => {
  const register = (answer: unknown, password: string | null = null) => {
    const { bank, requests } = bankWith(answer);
    return { requests, result: bank.registerKey('spki', password, signal) };
  };

  it('is registered, with the password only when there is one', async () => {
    const known = register({ id: 'key_1' });
    expect(await known.result).toEqual({ keyId: 'key_1' });
    expect(known.requests[0]?.body).toEqual({ publicKey: 'spki' });
    const fresh = register({ id: 'key_1' }, 'secret');
    await fresh.result;
    expect(fresh.requests[0]?.body).toEqual({ publicKey: 'spki', password: 'secret' });
  });

  it.each([
    ['password_required', 'passwordRequired'],
    ['wrong_password', 'wrongPassword'],
  ])('%s is an answer, not a failure', async (word, problem) => {
    const error = new ApiError({ kind: 'forbidden', code: word });
    expect(await register(error).result).toEqual({ problem });
  });

  it('fails like any other call for the rest', async () => {
    const limited = new ApiError({ kind: 'rateLimited', retryAfterMs: null });
    await expect(register(limited).result).rejects.toEqual(new AppError('rateLimited'));
    const other = new ApiError({ kind: 'forbidden', code: 'other' });
    await expect(register(other).result).rejects.toEqual(new AppError('rejected', 'other'));
  });
});

it('sends the same request for the same transfer, however often', async () => {
  const { bank, requests } = bankWith(TRANSFER);
  const confirmed = testConfirmed(testReview(testDraft({ amountText: '٢٥' })));
  await bank.submit(confirmed, signal);
  await bank.submit(confirmed, signal);
  const [first, second] = requests.map(({ body, headers }) => JSON.stringify([body, headers]));
  expect(first).toBe(second);
});
