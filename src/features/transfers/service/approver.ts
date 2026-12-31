import { type AppFailure, failureIn } from '@/core/app-error';

import type { TransferReview } from '../domain/quote';
import type { Approval } from '../domain/sent-transfer';
import { signingPayload } from '../domain/signing-payload';
import {
  type KeyRegistration,
  SignerError,
  type SignerProblem,
  type SigningKey,
  type SignPrompt,
  type TransfersBank,
  type TransferSigner,
  type Visit,
} from './ports';

/** Whether this phone can approve a transfer right now. */
export type Readiness =
  | { readonly status: 'ready'; readonly keyId: string; readonly isForDevelopment: boolean }
  | {
      readonly status: 'needsPassword';
      /** A key that died with a new face or finger, or a phone that never had one. */
      readonly because: 'newKey' | 'keyInvalidated';
      readonly problem: 'wrongPassword' | AppFailure | null;
    }
  | { readonly status: 'unavailable'; readonly problem: SignerProblem }
  | { readonly status: 'failed'; readonly failure: AppFailure };

const problemIn = (error: unknown): SignerProblem =>
  error instanceof SignerError ? error.problem : 'failed';

/**
 * The key of this phone and what the bank knows of it. The bank takes a new key only with the
 * password. So somebody who knows the PIN of the phone and adds their own finger still cannot
 * approve a transfer. See ADR 015.
 */
export class Approver {
  /** One look for everybody who asks at the same time, or two of them would make two keys. */
  private looking: Promise<Readiness> | null = null;
  private wasInvalidated = false;

  constructor(
    private readonly signer: TransferSigner,
    private readonly bank: TransfersBank,
    private readonly visit: Visit,
  ) {}

  prepare = (): Promise<Readiness> => this.looking ?? this.look(() => this.register(null));

  /** Brings the key of this phone to the bank. After a look that is not over yet, or its older
   * answer would replace this one. */
  setUp = (password: string): Promise<Readiness> => {
    const before = this.looking;
    return this.look(async () => {
      await before;
      return this.register(password);
    });
  };

  approve = async (
    keyId: string,
    review: TransferReview,
    { idempotencyKey, prompt }: { idempotencyKey: string; prompt: SignPrompt },
  ): Promise<Approval | { readonly problem: SignerProblem }> => {
    try {
      return {
        keyId,
        signature: await this.signer.sign(signingPayload(review, idempotencyKey), prompt),
      };
    } catch (error) {
      const problem = problemIn(error);
      if (problem === 'keyInvalidated') await this.dropKey();
      return { problem };
    }
  };

  private look(work: () => Promise<Readiness>): Promise<Readiness> {
    const looking = work().finally(() => {
      if (this.looking === looking) this.looking = null;
    });
    this.looking = looking;
    return looking;
  }

  private async register(password: string | null): Promise<Readiness> {
    let key: SigningKey;
    try {
      key = (await this.livingKey()) ?? (await this.signer.createKey());
    } catch (error) {
      return { status: 'unavailable', problem: problemIn(error) };
    }
    try {
      const { signal } = this.visit;
      return this.readinessAfter(await this.bank.registerKey(key.publicKey, password, signal), key);
    } catch (error) {
      const failure = failureIn(error);
      return password === null ? { status: 'failed', failure } : this.needsPassword(failure);
    }
  }

  private readinessAfter(answer: KeyRegistration, key: SigningKey): Readiness {
    if ('problem' in answer) {
      return this.needsPassword(answer.problem === 'wrongPassword' ? 'wrongPassword' : null);
    }
    this.wasInvalidated = false;
    const { isForDevelopment } = key;
    return { status: 'ready', keyId: answer.keyId, isForDevelopment };
  }

  private needsPassword(problem: 'wrongPassword' | AppFailure | null): Readiness {
    const because = this.wasInvalidated ? 'keyInvalidated' : 'newKey';
    return { status: 'needsPassword', because, problem };
  }

  private async livingKey(): Promise<SigningKey | null> {
    try {
      return await this.signer.getKey();
    } catch (error) {
      if (problemIn(error) !== 'keyInvalidated') throw error;
      await this.dropKey();
      return null;
    }
  }

  private async dropKey(): Promise<void> {
    this.wasInvalidated = true;
    // Making a new one replaces it as well.
    await this.signer.deleteKey().catch(() => undefined);
  }
}
