import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Reads a message aloud to a screen reader when it appears or changes. */
export function useAnnounce(message: string | undefined): void {
  useEffect(() => {
    if (message !== undefined) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}
