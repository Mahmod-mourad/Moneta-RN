/** Every other test replaces this file with a fake. */
import { Platform } from 'react-native';

const mockNative = {
  isDeviceLockSet: jest.fn(() => false),
  elapsedMs: jest.fn(() => 7),
  setPrivacyCover: jest.fn(() => Promise.resolve()),
  uncover: jest.fn(() => Promise.resolve()),
  setSwitchDirection: jest.fn(() => Promise.resolve()),
  setOwnerSheet: jest.fn(() => Promise.resolve()),
  setDarkSystemButtons: jest.fn(() => Promise.resolve()),
};
jest.mock('expo', () => ({ requireNativeModule: () => mockNative }));

const device = jest.requireActual<typeof import('./index')>('./index');

afterEach(() => {
  jest.restoreAllMocks();
});

it('passes on what the phone says and what it is told', async () => {
  expect([device.isDeviceLockSet(), device.elapsedMs()]).toEqual([false, 7]);
  await device.setPrivacyCover(true);
  await device.setPrivacyCover(false);
  expect(mockNative.setPrivacyCover.mock.calls).toEqual([[true], [false]]);
  await device.uncover();
  expect(mockNative.uncover).toHaveBeenCalledTimes(1);
});

it.each([
  ['ios', 1, 0],
  ['android', 0, 1],
] as const)('calls on %s only what exists there', async (os, switches, buttons) => {
  jest.replaceProperty(Platform, 'OS', os);
  mockNative.setSwitchDirection.mockClear();
  mockNative.setDarkSystemButtons.mockClear();
  mockNative.setOwnerSheet.mockClear();
  await device.setSwitchDirection(true);
  await device.setDarkSystemButtons(true);
  await device.setOwnerSheet(true);
  expect(mockNative.setSwitchDirection).toHaveBeenCalledTimes(switches);
  expect(mockNative.setOwnerSheet).toHaveBeenCalledTimes(switches);
  expect(mockNative.setDarkSystemButtons).toHaveBeenCalledTimes(buttons);
});
