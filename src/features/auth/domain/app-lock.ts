/** What the phone said about the person in front of it. */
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
 * Whether the lock counts. Without a screen lock nobody could open the app again, and nothing
 * protects the phone either. `null` means that it could not be found out: an error in a security
 * check must not open the app.
 */
export const isLockEnforced = (isOn: boolean | null, hasScreenLock: boolean | null): boolean =>
  isOn !== false && hasScreenLock !== false;

/** `awayMs` must come from a clock that a person cannot turn back. */
export const mustLockAfter = (awayMs: number): boolean => awayMs >= LOCK_AFTER_MS;
