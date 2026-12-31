import { createContext, type ReactNode, useContext, useSyncExternalStore } from 'react';

import type { SessionState } from '../domain/session-state';
import type { AppLock, LockState } from '../service/app-lock';
import type { SessionStore } from '../service/session-store';

export interface AuthServices {
  readonly session: SessionStore;
  readonly lock: AppLock;
  /** Something on this phone has no answer yet, and logging out forgets it. */
  readonly hasOpenTransfer: () => boolean;
  /** The person wrote something that the bank does not have, and logging out deletes it. */
  readonly hasUnsentNotes: () => boolean;
  /** The bank is inside the app, and any email and password open it. */
  readonly isDemo: boolean;
}

const AuthContext = createContext<AuthServices | null>(null);

export function AuthProvider({ auth, children }: { auth: AuthServices; children: ReactNode }) {
  return <AuthContext value={auth}>{children}</AuthContext>;
}

export function useAuth(): AuthServices {
  const auth = useContext(AuthContext);
  if (auth === null) throw new Error('AuthProvider is missing above this component');
  return auth;
}

export function useSessionState(): SessionState {
  const { session } = useAuth();
  return useSyncExternalStore(session.subscribe, session.getState);
}

export function useLockState(): LockState {
  const { lock } = useAuth();
  return useSyncExternalStore(lock.subscribe, lock.getState);
}
