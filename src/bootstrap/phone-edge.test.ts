/** What the app takes from the phone. */
import { randomUUID } from 'expo-crypto';
import { authenticateAsync } from 'expo-local-authentication';

import { elapsedMs, isDeviceLockSet, setPrivacyCover, uncover } from '@modules/moneta-device';

import { ownerDevice } from './owner-device';
import { createPlatformPorts } from './platform-ports';

jest.mock('expo-sqlite/kv-store');
jest.mock('expo-local-authentication', () => ({
  AuthenticationType: { FINGERPRINT: 1, FACIAL_RECOGNITION: 2 },
  authenticateAsync: jest.fn(() => Promise.resolve({ success: true })),
  isEnrolledAsync: jest.fn(() => Promise.resolve(true)),
  supportedAuthenticationTypesAsync: jest.fn(() => Promise.resolve([2])),
}));

it('measures the time away with the clock that goes on while the phone sleeps', () => {
  jest.mocked(elapsedMs).mockReturnValueOnce(42);
  expect(createPlatformPorts().elapsedMs()).toBe(42);
});

it('puts the cover of the phone on, and takes it off', () => {
  const { coverInAppSwitcher } = createPlatformPorts();
  coverInAppSwitcher(true);
  coverInAppSwitcher(false);
  expect(jest.mocked(setPrivacyCover).mock.calls).toEqual([[true], [false]]);
});

it('shows the app again only after the lock screen had two frames to be drawn', () => {
  const frames: FrameRequestCallback[] = [];
  jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((frame) => frames.push(frame));
  jest.mocked(uncover).mockClear();
  createPlatformPorts().uncover();
  frames.shift()?.(0);
  expect(uncover).not.toHaveBeenCalled();
  frames.shift()?.(16);
  expect(uncover).toHaveBeenCalledTimes(1);
});

it('gives each request an id of its own', () => {
  expect(createPlatformPorts().bank.newId).toBe(randomUUID);
});

it('lets the passcode in when the face is not recognized, and names the button to close', async () => {
  await ownerDevice.authenticate('فتح القفل', 'إلغاء');
  expect(authenticateAsync).toHaveBeenCalledWith({
    promptMessage: 'فتح القفل',
    cancelLabel: 'إلغاء',
    disableDeviceFallback: false,
  });
});

it('asks the phone itself whether it has a screen lock', () => {
  jest.mocked(isDeviceLockSet).mockReturnValueOnce(false);
  expect(ownerDevice.hasScreenLock()).toBe(false);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('a release build', () => {
  const release = globalThis as unknown as { __DEV__: boolean };
  const env = process.env as Record<string, string | undefined>;
  afterEach(() => {
    release.__DEV__ = true;
    delete env['EXPO_PUBLIC_BANK_URL'];
  });

  it.each(['http://bank.test', undefined])('does not start with the address %s', (address) => {
    release.__DEV__ = false;
    if (address !== undefined) env['EXPO_PUBLIC_BANK_URL'] = address;
    expect(() => createPlatformPorts()).toThrow('https://');
  });
});
