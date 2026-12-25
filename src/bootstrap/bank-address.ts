/** The mock bank on this Mac. An Android emulator reaches it after `adb reverse`. */
const LOCAL = 'http://localhost:3111';

/** Without TLS everyone on the network can read the tokens, so only a development build may. */
export function bankAddress(configured: string | undefined, isDevelopment: boolean): string {
  const address = configured ?? (isDevelopment ? LOCAL : '');
  if (address.startsWith('https://') || (isDevelopment && address.startsWith('http://'))) {
    return address;
  }
  throw new Error('EXPO_PUBLIC_BANK_URL must start with https:// in a release build');
}
