import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Reads a message aloud to a screen reader when it appears or changes. When the same thing can go
 * wrong twice in a row, pass how many times it has: the message alone would stay silent.
 */
export function useAnnounce(message: string | undefined, times = 1): void {
  useEffect(() => {
    if (message !== undefined) AccessibilityInfo.announceForAccessibility(message);
  }, [message, times]);
}
