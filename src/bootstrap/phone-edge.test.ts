/** What the app takes from the phone. */
import { randomUUID } from 'expo-crypto';
import { authenticateAsync } from 'expo-local-authentication';

import { elapsedMs, isDeviceLockSet, setPrivacyCover, uncover } from '@modules/moneta-device';

import { ownerDevice } from './owner-device';
import { createPlatformPorts } from './platform-ports';

jest.mock('expo-sqlite/kv-store');
jest.mock('expo-local-authentication', () => ({
  authenticateAsync: jest.fn(() => Promise.resolve({ success: true })),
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

it('writes each request down in development', () => {
  const written = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  const line = { id: 'id-1', method: 'GET', path: '/me', attempt: 2, ms: 34, outcome: '200' };
  createPlatformPorts().bank.log?.(line);
  expect(written.mock.calls).toEqual([['GET /me 200, 34 ms, try 2, id-1']]);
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

  it('writes no request down', () => {
    release.__DEV__ = false;
    env['EXPO_PUBLIC_BANK_URL'] = 'https://bank.test';
    expect(createPlatformPorts().bank.log).toBeUndefined();
  });

  it.each(['http://bank.test', undefined])('does not start with the address %s', (address) => {
    release.__DEV__ = false;
    if (address !== undefined) env['EXPO_PUBLIC_BANK_URL'] = address;
    expect(() => createPlatformPorts()).toThrow('https://');
  });
});
