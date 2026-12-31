import { requireNativeModule } from 'expo';

/** Where the private key lives. `software` exists only in a debug build, on a simulator or emulator. */
export type KeyProtection = 'secureEnclave' | 'strongBox' | 'trustedEnvironment' | 'software';

export interface SigningKey {
  /** P-256, SPKI, DER, base64. */
  readonly publicKey: string;
  readonly protection: KeyProtection;
}

export interface SignPrompt {
  /** Shown on Android only. */
  readonly title: string;
  /** What is about to be signed, in words. The sheet of Face ID does not show it. */
  readonly detail: string;
  readonly cancel: string;
}

const PROBLEMS = [
  /** The person closed the sheet, or the system did. */
  'cancelled',
  /** Too many wrong tries. The phone wants its passcode first. */
  'lockedOut',
  /** No face or finger is enrolled. */
  'notEnrolled',
  /** A face or finger was added after the key was made, so the key is dead. */
  'keyInvalidated',
  /** This phone cannot keep such a key, or Face ID is not allowed for the app. */
  'noHardware',
  'failed',
] as const;

export type SignerProblem = (typeof PROBLEMS)[number];

/** What a rejected call means. `failed` for everything that has no name of its own. */
export function signerProblemOf(error: unknown): SignerProblem {
  const code = error instanceof Error && 'code' in error ? error.code : undefined;
  return PROBLEMS.find((problem) => problem === code) ?? 'failed';
}

interface MonetaSignerModule {
  getKey(): Promise<SigningKey | null>;
  createKey(): Promise<SigningKey>;
  deleteKey(): Promise<void>;
  sign(payload: string, prompt: SignPrompt): Promise<string>;
}

const native = requireNativeModule<MonetaSignerModule>('MonetaSigner');

/** The key of this phone, or null when there is none. Asks nobody. */
export function getKey(): Promise<SigningKey | null> {
  return native.getKey();
}

/** Makes a new key. One that was there before is gone. */
export function createKey(): Promise<SigningKey> {
  return native.createKey();
}

export async function deleteKey(): Promise<void> {
  await native.deleteKey();
}

/**
 * Asks for a face or a finger, and signs exactly these bytes with it: ECDSA with SHA-256, DER,
 * base64. Every signature asks again.
 */
export function sign(payload: string, prompt: SignPrompt): Promise<string> {
  return native.sign(payload, prompt);
}
