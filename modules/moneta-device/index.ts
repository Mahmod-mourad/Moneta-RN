import { requireNativeModule } from 'expo';
import { Platform } from 'react-native';

interface MonetaDeviceModule {
  isDeviceLockSet(): boolean;
  elapsedMs(): number;
  setPrivacyCover(isOn: boolean): Promise<void>;
  uncover(): Promise<void>;
  /** iOS only. */
  excludeFromBackup(folder: string): Promise<void>;
  /** iOS only. */
  setSwitchDirection(isRightToLeft: boolean): Promise<void>;
  /** iOS only. */
  setOwnerSheet(isOpen: boolean): Promise<void>;
  /** Android only. */
  setDarkSystemButtons(isDark: boolean): Promise<void>;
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

/**
 * While it is on, the picture for the app switcher shows no content of the app, and an app that comes back from the
 * background stays covered until `uncover`.
 */
export function setPrivacyCover(isOn: boolean): Promise<void> {
  return native.setPrivacyCover(isOn);
}

/** Takes the cover away after the app came back. Does nothing when the app was left again. */
export function uncover(): Promise<void> {
  return native.uncover();
}

/**
 * Keeps a folder, and all that is ever put in it, out of backups. On Android `allowBackup` is off
 * for the whole app.
 */
export async function excludeFromBackup(folder: string): Promise<void> {
  if (Platform.OS === 'ios') await native.excludeFromBackup(folder);
}

/**
 * While our own sheet for a face or finger is open, the privacy cover waits until the app really
 * goes to the background. Until then the review can be seen in the app switcher. The sheet of Android does not pause the app, so nothing covers it there.
 */
export async function setOwnerSheet(isOpen: boolean): Promise<void> {
  if (Platform.OS === 'ios') await native.setOwnerSheet(isOpen);
}

/** On Android a switch follows the views around it by itself. */
export async function setSwitchDirection(isRightToLeft: boolean): Promise<void> {
  if (Platform.OS === 'ios') await native.setSwitchDirection(isRightToLeft);
}

/**
 * Dark buttons are for a light app. iOS has no such buttons, and picks the look of its own bars
 * by itself.
 */
export async function setDarkSystemButtons(isDark: boolean): Promise<void> {
  if (Platform.OS === 'android') await native.setDarkSystemButtons(isDark);
}
