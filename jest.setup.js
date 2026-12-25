/* global jest */
// The library's own mock: a phone of 320 by 640 without a notch. The real provider draws nothing
// until the native side has measured it, which never happens here.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
