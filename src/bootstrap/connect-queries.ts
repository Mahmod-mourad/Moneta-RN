import { focusManager, onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener } from 'expo-network';
import { AppState } from 'react-native';

/** A browser tells TanStack Query about focus and connection by itself. A phone does not. */
export function connectQueriesToPhone(): void {
  AppState.addEventListener('change', (state) => {
    focusManager.setFocused(state === 'active');
  });
  onlineManager.setEventListener((setOnline) => {
    const subscription = addNetworkStateListener(({ isConnected }) => {
      // Unknown counts as online: a request then finds out, instead of waiting for good.
      setOnline(isConnected !== false);
    });
    return () => {
      subscription.remove();
    };
  });
}
