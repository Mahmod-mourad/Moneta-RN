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

export function createSessionStore(repository: AuthRepository): SessionStore {
  let state: SessionState = { status: 'restoring' };
  const listeners = new Set<() => void>();
  const change = (next: SessionChange) => {
    const before = state;
    state = nextSession(state, next);
    if (state === before) return;
    listeners.forEach((listener) => {
      listener();
    });
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    restore: async () => {
      const result = await restoreSession(repository);
      if (result.type === 'failed') return result.failure;
      // A log out while the server was still answering: that answer is about nobody.
      if (state.status === 'restoring') change(result);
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
