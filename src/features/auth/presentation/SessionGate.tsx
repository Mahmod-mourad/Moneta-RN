import type { ReactNode } from 'react';

import { useLockState, useSessionState } from './auth-context';
import { LockScreen } from './LockScreen';
import { RestoreScreen } from './RestoreScreen';
import { SignInScreen } from './SignInScreen';

/**
 * Shows the app only to a person who is signed in and unlocked. Otherwise the app is not there at
 * all: Android's back button and a link have no screen to go to.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const { status } = useSessionState();
  const { isLocked } = useLockState();
  if (status === 'signedOut') return <SignInScreen />;
  if (status === 'restoring') return <RestoreScreen />;
  return isLocked ? <LockScreen /> : children;
}
