import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Reads a message aloud to a screen reader when it appears or changes, after what is being read
 * now, so that two messages at once are both heard. When the same thing can go wrong twice in a
 * row, pass how many times it has: the message alone would stay silent.
 */
export function useAnnounce(message: string | undefined, times = 1): void {
  useEffect(() => {
    if (message === undefined) return;
    AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
  }, [message, times]);
}
