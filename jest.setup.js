// How the router knows that it is on a phone. Without it effects end in another order than there.
globalThis.navigator = { product: 'ReactNative' };

/* global jest */
// The library's own mock: a phone of 320 by 640 without a notch. The real provider draws nothing
// until the native side has measured it, which never happens here.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
// Our own native module is not in a test. A phone with a screen lock, on which no time passes.
jest.mock('@modules/moneta-device', () => ({
  isDeviceLockSet: jest.fn(() => true),
  elapsedMs: jest.fn(() => 0),
  setPrivacyCover: jest.fn(() => Promise.resolve()),
  uncover: jest.fn(() => Promise.resolve()),
  excludeFromBackup: jest.fn(() => Promise.resolve()),
  setSwitchDirection: jest.fn(() => Promise.resolve()),
  setOwnerSheet: jest.fn(() => Promise.resolve()),
  setDarkSystemButtons: jest.fn(() => Promise.resolve()),
}));
// A phone with a key, whose owner shows the right face.
jest.mock('@modules/moneta-signer', () => require('./modules/moneta-signer/test-signer'));
jest.mock('expo-network', () => ({
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
  getNetworkStateAsync: jest.fn(() => Promise.resolve({ isConnected: true })),
}));
// The library's own mock: a list of 400 by 900, with rows of 100.
require('@shopify/flash-list/jestSetup');
