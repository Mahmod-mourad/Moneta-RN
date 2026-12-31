/** What sending money needs from the bank, from the phone and from the rest of the app. */
import type { AppFailure } from '@/core/app-error';
import type { Money } from '@/core/money';

import type { Quote } from '../domain/quote';
import type { Refusal, TransferReceipt } from '../domain/receipt';
import type { SentTransfer } from '../domain/sent-transfer';
import type { ValidTransfer } from '../domain/transfer-draft';
import type { ConfirmedTransfer } from '../domain/transfer-state';

/** What one request to send money led to. */
export type SubmitAnswer =
  | { readonly kind: 'accepted'; readonly receipt: TransferReceipt }
  | { readonly kind: 'rejected'; readonly reason: Refusal }
  | { readonly kind: 'conflict'; readonly isQuoteExpired: boolean }
  /** The bank surely did nothing with it. */
  | { readonly kind: 'notSent'; readonly failure: AppFailure }
  /** Everything else. The money may have moved. `because` is only for the words on the screen. */
  | { readonly kind: 'unknown'; readonly because: AppFailure };

export type KeyRegistration =
  | { readonly keyId: string }
  /** The bank does not know this key, and takes a new one only with the password. */
  | { readonly problem: 'passwordRequired' | 'wrongPassword' };

/** All but `submit` reject with an `AppError`, or with an `AbortError` when the work was given up. */
export interface TransfersBank {
  quote: (transfer: ValidTransfer, signal: AbortSignal) => Promise<Quote>;
  /** Never rejects, because "it failed" is not enough to know about money. */
  submit: (confirmed: ConfirmedTransfer, signal: AbortSignal) => Promise<SubmitAnswer>;
  byId: (id: string, signal: AbortSignal) => Promise<TransferReceipt>;
  /** `null` when the bank has nothing for this key. */
  byKey: (idempotencyKey: string, signal: AbortSignal) => Promise<TransferReceipt | null>;
  registerKey: (
    publicKey: string,
    password: string | null,
    signal: AbortSignal,
  ) => Promise<KeyRegistration>;
}

/** The one transfer without an answer. It works at once, so nothing can come between saving and sending. */
export interface SentTransferStore {
  /** Throws when it is not safely saved. Then nothing may be sent. */
  save: (personId: string, sent: SentTransfer) => void;
  /** Throws when there is one that cannot be read. One of another person is deleted. */
  load: (personId: string) => SentTransfer | null;
  clear: () => void;
}

export type SignerProblem =
  'cancelled' | 'lockedOut' | 'notEnrolled' | 'keyInvalidated' | 'noHardware' | 'failed';

/** What the signer of the phone rejects with. */
export class SignerError extends Error {
  override readonly name = 'SignerError';

  constructor(readonly problem: SignerProblem) {
    super(problem);
  }
}

export interface SigningKey {
  readonly publicKey: string;
  /** Kept in software. That happens only in development, and the review says so. */
  readonly isForDevelopment: boolean;
}

/** The words on the sheet of the phone. */
export interface SignPrompt {
  readonly title: string;
  readonly detail: string;
  readonly cancel: string;
}

export interface TransferSigner {
  getKey: () => Promise<SigningKey | null>;
  createKey: () => Promise<SigningKey>;
  deleteKey: () => Promise<void>;
  /** Asks for a face or a finger each time. */
  sign: (payload: string, prompt: SignPrompt) => Promise<string>;
}

export interface TransferAccount {
  readonly id: string;
  readonly name: string;
  readonly balance: Money;
}

/** The accounts belong to another feature, so the app hands them over. */
export interface TransferAccounts {
  /** From this phone. `null` when the bank was never asked. */
  saved: () => Promise<{ accounts: readonly TransferAccount[]; updatedAt: Date } | null>;
  /** Asks the bank and saves its answer. */
  refresh: (signal: AbortSignal) => Promise<unknown>;
}

/** One person, from signing in to signing out. */
export interface Visit {
  readonly personId: string;
  /** Aborted at the end. Whatever comes after that is about nobody. */
  readonly signal: AbortSignal;
}
