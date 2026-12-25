import type { Credentials } from '../domain/credentials';
import type { Profile } from '../domain/session-state';

/** Every method rejects with an `AppError`, or with an `AbortError` when it is cancelled. */
export interface AuthRepository {
  /** Whether a session is saved on this phone. */
  hasSession: () => Promise<boolean>;
  /** Signs in and loads the profile. When a step fails, no session is left behind. */
  signIn: (credentials: Credentials) => Promise<Profile>;
  /** Who is signed in, as this phone remembers it. `null` when it does not. */
  savedProfile: () => Promise<Profile | null>;
  /** Asks the server, and remembers the answer. */
  loadProfile: () => Promise<Profile>;
  /**
   * Removes the session from this phone. The server hears about it when the function in the
   * answer is called.
   */
  endSession: () => Promise<() => Promise<void>>;
}
