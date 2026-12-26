import { authenticateAsync } from 'expo-local-authentication';

import type { OwnerDevice } from '@/features/auth';
import { isDeviceLockSet } from '@modules/moneta-device';

export const ownerDevice: OwnerDevice = {
  hasScreenLock: isDeviceLockSet,
  // The passcode of the phone is the way in when the face or the finger is not recognized.
  // Without a word for the button the library writes "Cancel", in English.
  authenticate: (promptMessage, cancelLabel) =>
    authenticateAsync({ promptMessage, cancelLabel, disableDeviceFallback: false }),
};
