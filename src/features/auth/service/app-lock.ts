import { isLockEnforced, mustLockAfter, type OwnerAnswer } from '../domain/app-lock';
import type { LockRepository, OwnerGuard } from './lock-ports';

export interface LockState {
  readonly isLocked: boolean;
  readonly isAsking: boolean;
  /** Why the last try did not open the app. A closed prompt is no problem to talk about. */
  readonly problem: 'failed' | 'unavailable' | null;
}

const OPEN: LockState = { isLocked: false, isAsking: false, problem: null };

function orNull<T>(read: () => T): T | null {
  try {
    return read();
  } catch {
    return null;
  }
}

/**
 * Locks the app after it was away. `now` is a clock that a person cannot turn back, and that goes
 * on while the phone sleeps.
 */
export class AppLock {
  /** Locked from the first frame, so that nothing shows while the saved session is checked. */
  private state: LockState;
  private leftAt: number | null = null;
  /** A prompt wanted while the app was away. Android shows none then, and never answers. */
  private wanted: string | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly repository: LockRepository,
    private readonly guard: OwnerGuard,
    private readonly now: () => number,
  ) {
    this.state = { ...OPEN, isLocked: this.counts() };
  }

  getState = (): LockState => this.state;

  /** Also calls back when the app returns, because the phone may have changed meanwhile. */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Somebody who passed the lock looks at the app. Only then may it ask for a face for money. */
  isAppOpen = (): boolean => !this.state.isLocked && this.leftAt === null;

  /** The app went to the background. */
  left = (): void => {
    // The first time counts: the app can go in and out of the background on its way.
    this.leftAt ??= this.now();
  };

  /** The app is back in front of a person who is signed in. */
  cameBack = async (): Promise<void> => {
    if (this.leftAt === null) return;
    const away = this.now() - this.leftAt;
    this.leftAt = null;
    this.tell();
    if (this.state.isLocked) return this.askNow();
    if (mustLockAfter(away) && this.counts()) this.set({ ...OPEN, isLocked: true });
  };

  unlock = async (reason: string): Promise<void> => {
    if (!this.state.isLocked || this.state.isAsking) return;
    if (this.leftAt !== null) {
      this.wanted = reason;
      return;
    }
    this.set({ isLocked: true, isAsking: true, problem: null });
    const answer = await this.answer(reason);
    // Signed out meanwhile. Read again, because the state may be another one after the wait.
    if (!this.getState().isAsking) return;
    // Without a screen lock there is no owner to check, so nobody is kept out.
    if (answer === 'confirmed' || answer === 'noScreenLock') this.set(OPEN);
    else
      this.set({
        isLocked: true,
        isAsking: false,
        problem: answer === 'cancelled' ? null : answer,
      });
  };

  /** Nobody is signed in, so there is nothing to lock. */
  release = (): void => {
    this.leftAt = null;
    this.wanted = null;
    this.set(OPEN);
  };

  /** `null` when the choice cannot be read. */
  isOn = (): boolean | null => orNull(() => this.repository.isOn());

  /** `null` when the phone cannot say it. */
  hasScreenLock = (): boolean | null => orNull(() => this.guard.hasScreenLock());

  /** Asks once before the lock is on, so that nobody turns on a lock they cannot open. */
  turnOn = async (reason: string): Promise<OwnerAnswer | 'notSaved'> => {
    const answer = await this.answer(reason);
    return answer === 'confirmed' && !this.save(true) ? 'notSaved' : answer;
  };

  /** Asks too. Otherwise whoever holds the open app could take the lock away for good. */
  turnOff = async (reason: string): Promise<OwnerAnswer | 'notSaved'> => {
    const answer = await this.answer(reason);
    const isAllowed = answer === 'confirmed' || answer === 'noScreenLock';
    return isAllowed && !this.save(false) ? 'notSaved' : answer;
  };

  private counts(): boolean {
    return isLockEnforced(this.isOn(), this.hasScreenLock());
  }

  private async askNow(): Promise<void> {
    const reason = this.wanted;
    this.wanted = null;
    if (reason !== null) await this.unlock(reason);
  }

  private async answer(reason: string): Promise<OwnerAnswer> {
    try {
      const answer = await this.guard.ask(reason);
      // The owner was here just now, so the time away starts again.
      if (answer === 'confirmed' && this.leftAt !== null) this.leftAt = this.now();
      return answer;
    } catch {
      return 'unavailable';
    }
  }

  private save(isOn: boolean): boolean {
    try {
      this.repository.setOn(isOn);
      return true;
    } catch {
      return false;
    }
  }

  private set(next: LockState): void {
    this.state = next;
    this.tell();
  }

  private tell(): void {
    this.listeners.forEach((listener) => {
      listener();
    });
  }
}
