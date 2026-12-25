import type { OwnerAnswer, OwnerCheck } from '../domain/app-lock';

/** Where the choice "lock the app" is kept. Both may throw when storage fails. */
export interface LockRepository {
  isOn: () => boolean;
  setOn: (isOn: boolean) => void;
}

/** Asks the phone whether its owner is there: face, fingerprint or the screen lock. */
export interface OwnerGuard {
  check: () => Promise<OwnerCheck>;
  /** Shows the prompt of the phone. `reason` is the text in it, already translated. */
  ask: (reason: string) => Promise<OwnerAnswer>;
}
