/** What the phone can use to check that its owner is there. */
export type OwnerCheck =
  | 'face'
  | 'fingerprint'
  | 'passcode'
  /** No screen lock at all, so nothing can be checked and nothing protects the phone either. */
  | 'none'
  /** It cannot be told right now. */
  | 'unknown';

export type OwnerAnswer =
  | 'confirmed'
  /** The person closed the prompt. */
  | 'cancelled'
  /** Not recognized, or too many tries. */
  | 'failed'
  | 'noScreenLock'
  | 'unavailable';

/** How long the app can be away before it locks. */
export const LOCK_AFTER_MS = 30_000;

/**
 * Whether the lock counts. Without a screen lock nobody could open the app again. `null` means
 * that the choice could not be read: an error in a security check must not open the app.
 */
export const isLockEnforced = (isOn: boolean | null, check: OwnerCheck): boolean =>
  check !== 'none' && isOn !== false;

/** `awayMs` must come from a clock that a person cannot turn back. */
export const mustLockAfter = (awayMs: number): boolean => awayMs >= LOCK_AFTER_MS;
