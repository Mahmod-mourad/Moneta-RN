import { requireNativeModule } from 'expo';

interface MonetaDeviceModule {
  isDeviceLockSet(): boolean;
}

const native = requireNativeModule<MonetaDeviceModule>('MonetaDevice');

/** Whether the phone has a passcode, PIN, pattern or password. The app lock needs one. */
export function isDeviceLockSet(): boolean {
  return native.isDeviceLockSet();
}
