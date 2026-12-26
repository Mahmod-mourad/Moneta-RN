import { AccessibilityInfo } from 'react-native';

/** For tests: what a screen reader is told from now on, in order. */
export function listenToAnnouncements(): () => string[] {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
  announce.mockClear();
  return () => announce.mock.calls.map(([message]) => message);
}
