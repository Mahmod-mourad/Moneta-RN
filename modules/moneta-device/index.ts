import { requireNativeModule } from 'expo';

interface MonetaDeviceModule {
  isDeviceLockSet(): boolean;
  elapsedMs(): number;
  setPrivacyCover(isOn: boolean): Promise<void>;
}

const native = requireNativeModule<MonetaDeviceModule>('MonetaDevice');

/** Whether the phone has a passcode, PIN, pattern or password. The app lock needs one. */
export function isDeviceLockSet(): boolean {
  return native.isDeviceLockSet();
}

/**
 * Milliseconds on a clock that nobody can set and that goes on while the phone sleeps. On Android
 * `performance.now()` stops then, so a phone that lay still all night looks like it was away for
 * seconds.
 */
export function elapsedMs(): number {
  return native.elapsedMs();
}

/** While it is on, the app switcher shows no content of the app. */
export function setPrivacyCover(isOn: boolean): Promise<void> {
  return native.setPrivacyCover(isOn);
}
