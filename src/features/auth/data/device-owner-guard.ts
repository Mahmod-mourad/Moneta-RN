import { type LocalAuthenticationResult } from 'expo-local-authentication';

import type { OwnerAnswer, OwnerCheck } from '../domain/app-lock';
import type { OwnerGuard } from '../service/lock-ports';

/** What the phone offers. Bootstrap gives the real functions, tests give their own. */
export interface OwnerDevice {
  /** False only when the phone says that it has no screen lock. */
  hasScreenLock: () => boolean;
  /** Fingerprints or a face are set up. */
  isEnrolled: () => Promise<boolean>;
  hasFace: () => Promise<boolean>;
  hasFingerprint: () => Promise<boolean>;
  authenticate: (reason: string, cancel: string) => Promise<LocalAuthenticationResult>;
}

const CANCELLED = ['user_cancel', 'system_cancel', 'app_cancel'];
const NOT_RECOGNIZED = ['authentication_failed', 'lockout', 'user_fallback', 'timeout'];

/** `cancelWord` is asked each time, because the language can change. */
export function createDeviceOwnerGuard(device: OwnerDevice, cancelWord: () => string): OwnerGuard {
  return {
    check: async (): Promise<OwnerCheck> => {
      if (!device.hasScreenLock()) return 'none';
      if (!(await device.isEnrolled())) return 'passcode';
      // Some Android phones have both, and the system picks one of them.
      const [face, fingerprint] = await Promise.all([device.hasFace(), device.hasFingerprint()]);
      if (face === fingerprint) return 'unknown';
      return face ? 'face' : 'fingerprint';
    },
    ask: async (reason): Promise<OwnerAnswer> => {
      // Asked apart, because "not enrolled" in the answer means something else on each platform.
      if (!device.hasScreenLock()) return 'noScreenLock';
      const answer = await device.authenticate(reason, cancelWord());
      if (answer.success) return 'confirmed';
      if (CANCELLED.includes(answer.error)) return 'cancelled';
      return NOT_RECOGNIZED.includes(answer.error) ? 'failed' : 'unavailable';
    },
  };
}
