/** The only file of Auth that the rest of the app may import. */
import type { ApiClient } from '@moneta/networking';

import { createDeviceOwnerGuard, type OwnerDevice } from './data/device-owner-guard';
import { createRemoteAuthRepository } from './data/remote-auth-repository';
import {
  createLockRepository,
  createProfileStorage,
  type SecretStore,
} from './data/secure-storage';
import type { AuthServices } from './presentation/auth-context';
import { AppLock } from './service/app-lock';
import { connectPhone, type PhoneEvents } from './service/connect-phone';
import { createSessionStore } from './service/session-store';

export { renewSession } from './data/auth-api';
export type { OwnerDevice } from './data/device-owner-guard';
export { forgetOldInstallation, type InstallMarker } from './data/first-launch';
export { createTokenStorage, type SecretStore } from './data/secure-storage';
export { AccountSection } from './presentation/AccountSection';
export { AuthProvider } from './presentation/auth-context';
export { SessionGate } from './presentation/SessionGate';

export interface AuthPorts extends PhoneEvents {
  client: ApiClient;
  secrets: SecretStore;
  owner: OwnerDevice;
  /** The word on the button that closes the prompt of the phone. */
  cancelWord: () => string;
  /** Milliseconds on a clock that nobody can set and that goes on while the phone sleeps. */
  elapsedMs: () => number;
  hasOpenTransfer: () => boolean;
  hasUnsentNotes: () => boolean;
  /** The bank is inside the app, and any email and password open it. */
  isDemo: boolean;
}

export type Auth = AuthServices;

export function createAuth(ports: AuthPorts): Auth {
  const guard = createDeviceOwnerGuard(ports.owner, ports.cancelWord);
  const session = createSessionStore(
    createRemoteAuthRepository(ports.client, createProfileStorage(ports.secrets)),
  );
  const lock = new AppLock(createLockRepository(ports.secrets), guard, ports.elapsedMs);
  connectPhone(session, lock, ports);
  const { hasOpenTransfer, hasUnsentNotes, isDemo } = ports;
  return { session, lock, hasOpenTransfer, hasUnsentNotes, isDemo };
}
