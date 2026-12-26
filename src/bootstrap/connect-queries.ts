import { focusManager, onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from 'expo-network';
import { AppState } from 'react-native';

/** A browser tells TanStack Query about focus and connection by itself. A phone does not. */
export function connectQueriesToPhone(): void {
  AppState.addEventListener('change', (state) => {
    focusManager.setFocused(state === 'active');
  });
  onlineManager.setEventListener((setOnline) => {
    let hasHeard = false;
    const hear = ({ isConnected }: NetworkState) => {
      hasHeard = true;
      // Unknown counts as online: a request then finds out, instead of waiting for good.
      setOnline(isConnected !== false);
    };
    const subscription = addNetworkStateListener(hear);
    // Android says nothing before there is a network. Without this question the first network is no
    // change for the queries, and nothing that failed is asked again.
    void getNetworkStateAsync()
      .then((state) => {
        if (!hasHeard) hear(state);
      })
      .catch(() => undefined);
    return () => {
      subscription.remove();
    };
  });
}
