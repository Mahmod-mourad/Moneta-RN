import { focusManager, onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener } from 'expo-network';
import { AppState } from 'react-native';

import { connectQueriesToPhone } from './connect-queries';

it('tells the queries when the app is in front and when the phone is connected', () => {
  const appState = jest.spyOn(AppState, 'addEventListener');
  connectQueriesToPhone();
  const stop = onlineManager.subscribe(() => undefined);

  const change = appState.mock.calls[0]?.[1];
  change?.('background');
  expect(focusManager.isFocused()).toBe(false);
  change?.('active');
  expect(focusManager.isFocused()).toBe(true);

  const network = jest.mocked(addNetworkStateListener).mock.calls[0]?.[0];
  network?.({ isConnected: false });
  expect(onlineManager.isOnline()).toBe(false);
  // Not known.
  network?.({});
  expect(onlineManager.isOnline()).toBe(true);
  stop();
});
