/** For tests: a bank that keeps transfers by key like the real one, and a phone that signs. */
import { AppError } from '@/core/app-error';
import { Money } from '@/core/money';

import type { TransferReceipt } from '../domain/receipt';
import type { SentTransfer } from '../domain/sent-transfer';
import { APPROVAL, MOMENT, testDraft, testReceipt } from '../domain/test-transfer';
import type { ValidTransfer } from '../domain/transfer-draft';
import type { ConfirmedTransfer } from '../domain/transfer-state';
import {
  type KeyRegistration,
  type SentTransferStore,
  SignerError,
  type SignerProblem,
  type SigningKey,
  type SignPrompt,
  type SubmitAnswer,
  type TransfersBank,
  type TransferSigner,
} from './ports';
import { TransferFlow } from './transfer-flow';

const UNKNOWN: SubmitAnswer = { kind: 'unknown', because: 'timeout' };

/** `arrives`: the bank has it and the answer is lost. `vanishes`: it never got there. */
type Submit = 'answers' | 'arrives' | 'vanishes' | SubmitAnswer;

export class FakeBank implements TransfersBank {
  /** What happens to the next requests, in order. After that they are answered. */
  submits: Submit[] = [];
  readonly sent: ConfirmedTransfer[] = [];
  readonly transfers = new Map<string, TransferReceipt>();
  readonly log: string[] = [];
  /** Set to make every other call fail. */
  error: AppError | null = null;
  password = 'right';
  readonly keys = new Set(['spki-1']);
  private quotes = 0;
  private gate: Promise<void> | null = null;

  /** Nothing is answered until the function that comes back is called. */
  hold(): () => void {
    let open = () => {};
    this.gate = new Promise((resolve) => (open = resolve));
    return () => {
      this.gate = null;
      open();
    };
  }

  quote = async ({ fromAccountId, amount }: ValidTransfer) => {
    await this.answer('quote');
    this.quotes += 1;
    const id = `qt_${String(this.quotes)}`;
    const expiresAt = new Date(MOMENT.getTime() + 300_000);
    return {
      id,
      fromAccountId,
      amount,
      rate: null,
      fee: Money.of(0n, 'EUR'),
      debit: amount,
      expiresAt,
    };
  };

  submit = async (confirmed: ConfirmedTransfer): Promise<SubmitAnswer> => {
    this.log.push('submit');
    this.sent.push(confirmed);
    const next = this.submits.shift() ?? 'answers';
    if (next === 'vanishes') return UNKNOWN;
    if (typeof next === 'object') return next;
    const { idempotencyKey, review } = confirmed;
    const { amount, iban } = review.transfer;
    const known = this.transfers.get(idempotencyKey);
    const id = `trf_${String(this.transfers.size + 1)}`;
    const receipt = known ?? testReceipt('pending', { id, amount, iban });
    this.transfers.set(idempotencyKey, receipt);
    await this.gate;
    return next === 'arrives' ? UNKNOWN : { kind: 'accepted', receipt };
  };

  byId = async (id: string) => {
    await this.answer('byId');
    const found = [...this.transfers.values()].find((receipt) => receipt.id === id);
    if (found === undefined) throw new AppError('notFound');
    return found;
  };

  byKey = async (key: string) => {
    await this.answer('byKey');
    return this.transfers.get(key) ?? null;
  };

  registerKey = async (publicKey: string, password: string | null): Promise<KeyRegistration> => {
    await this.answer(password === null ? 'key' : 'key with password');
    if (!this.keys.has(publicKey)) {
      if (password === null) return { problem: 'passwordRequired' };
      if (password !== this.password) return { problem: 'wrongPassword' };
      this.keys.add(publicKey);
    }
    return { keyId: `id of ${publicKey}` };
  };

  private async answer(what: string): Promise<void> {
    this.log.push(what);
    await this.gate;
    if (this.error !== null) throw this.error;
  }
}

export class FakeSigner implements TransferSigner {
  key: SigningKey | null = { publicKey: 'spki-1', isForDevelopment: false };
  /** What the phone answers instead of a signature. */
  problem: SignerProblem | null = null;
  keyProblem: SignerProblem | null = null;
  readonly signed: string[] = [];
  readonly prompts: SignPrompt[] = [];
  private made = 1;
  /** Runs while the sheet of the phone is open. */
  whileAsking: () => void = () => {};

  getKey = () => {
    if (this.keyProblem !== null) return Promise.reject(new SignerError(this.keyProblem));
    return Promise.resolve(this.key);
  };

  createKey = async () => {
    await Promise.resolve();
    if (this.keyProblem !== null) throw new SignerError(this.keyProblem);
    this.made += 1;
    this.key = { publicKey: `spki-${String(this.made)}`, isForDevelopment: false };
    return this.key;
  };

  deleteKey = () => {
    this.key = null;
    this.keyProblem = null;
    return Promise.resolve();
  };

  sign = async (payload: string, prompt: SignPrompt) => {
    this.signed.push(payload);
    this.prompts.push(prompt);
    await Promise.resolve();
    this.whileAsking();
    if (this.problem !== null) throw new SignerError(this.problem);
    return APPROVAL.signature;
  };
}

export class FakeSentStore implements SentTransferStore {
  saved: { personId: string; sent: SentTransfer } | null = null;
  isBroken = false;
  isUnreadable = false;

  save = (personId: string, sent: SentTransfer) => {
    if (this.isBroken) throw new Error('The disk is full');
    this.saved = { personId, sent };
  };

  load = (personId: string) => {
    if (this.isUnreadable) throw new Error('Damaged');
    return this.saved?.personId === personId ? this.saved.sent : null;
  };

  clear = () => {
    this.saved = null;
  };
}

export const PROMPT = () => ({ title: 'title', detail: 'detail', cancel: 'cancel' });

/** The bank and the disk outlive the app. `restart` is a new app on the same phone. */
export function createTestFlow() {
  const bank = new FakeBank();
  const signer = new FakeSigner();
  const sent = new FakeSentStore();
  const phone = { isOnline: true, isAppOpen: true, now: MOMENT, balanceChanges: 0, keys: 0 };
  const start = () =>
    new TransferFlow({
      bank,
      signer,
      sent,
      isOnline: () => phone.isOnline,
      canAsk: () => phone.isAppOpen,
      now: () => phone.now,
      newKey: () => {
        phone.keys += 1;
        return `00000000-0000-4000-8000-00000000000${String(phone.keys)}`;
      },
      onBalancesChanged: () => {
        phone.balanceChanges += 1;
      },
    });
  return { bank, signer, sent, phone, start };
}

/** Signed in, with the review of one transfer on the screen. */
export async function createTestReview(draft = testDraft()) {
  const all = createTestFlow();
  const flow = all.start();
  flow.open('layla');
  await flow.review(draft);
  flow.setReviewInSight(true);
  return { ...all, flow };
}
