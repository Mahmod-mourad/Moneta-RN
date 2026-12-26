import type { AppFailure } from '@/core/app-error';

import { nextSession, type SessionChange, type SessionState } from '../domain/session-state';
import type { AuthRepository } from './auth-repository';
import { logOut } from './log-out';
import { restoreSession } from './restore-session';
import { signIn, type SignInResult } from './sign-in';

/** Where the person stands, for every part of the app that depends on it. */
export interface SessionStore {
  getState: () => SessionState;
  subscribe: (listener: () => void) => () => void;
  /** The launch check. Gives what went wrong when it could not finish; it can be asked again. */
  restore: () => Promise<AppFailure | null>;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  logOut: () => Promise<'loggedOut' | 'failed'>;
  /** The server ended the session. */
  expired: () => void;
}

/** The state and everyone who listens to it. */
function createState() {
  let state: SessionState = { status: 'restoring' };
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    change: (next: SessionChange) => {
      const before = state;
      state = nextSession(state, next);
      if (state === before) return;
      listeners.forEach((listener) => {
        listener();
      });
    },
  };
}

export function createSessionStore(repository: AuthRepository): SessionStore {
  const { getState, subscribe, change } = createState();
  /** Asks the server behind the app that is already open. */
  const refreshProfile = async () => {
    const shown = getState();
    const profile = await repository.loadProfile();
    if (shown.status !== 'signedIn' || getState() !== shown) return;
    // What is saved on this phone belongs to the person that was shown.
    if (profile.id === shown.profile.id) change({ type: 'signedIn', profile });
  };

  return {
    getState,
    subscribe,
    restore: async () => {
      const result = await restoreSession(repository);
      if (result.type === 'failed') return result.failure;
      // A log out while the server was still answering: that answer is about nobody.
      if (getState().status !== 'restoring') return null;
      change(result);
      if (result.type === 'signedIn' && result.isFromPhone === true) {
        // Without an answer the saved one stays. A session that ended reports itself (`expired`).
        refreshProfile().catch(() => undefined);
      }
      return null;
    },
    signIn: async (email, password) => {
      const result = await signIn(repository, email, password);
      if (result.type === 'signedIn') change(result);
      return result;
    },
    logOut: async () => {
      const result = await logOut(repository);
      if (result === 'loggedOut') change({ type: 'loggedOut' });
      return result;
    },
    expired: () => {
      change({ type: 'expired' });
    },
  };
}
