import {
  AuthenticationType,
  authenticateAsync,
  isEnrolledAsync,
  supportedAuthenticationTypesAsync,
} from 'expo-local-authentication';

import type { OwnerDevice } from '@/features/auth';
import { isDeviceLockSet } from '@modules/moneta-device';

const supports = async (type: AuthenticationType) =>
  (await supportedAuthenticationTypesAsync()).includes(type);

export const ownerDevice: OwnerDevice = {
  hasScreenLock: isDeviceLockSet,
  isEnrolled: isEnrolledAsync,
  hasFace: () => supports(AuthenticationType.FACIAL_RECOGNITION),
  hasFingerprint: () => supports(AuthenticationType.FINGERPRINT),
  // The passcode of the phone is the way in when the face or the finger is not recognized.
  authenticate: (promptMessage) =>
    authenticateAsync({ promptMessage, disableDeviceFallback: false }),
};
