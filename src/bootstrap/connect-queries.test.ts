import { focusManager, onlineManager } from '@tanstack/react-query';
import { addNetworkStateListener, getNetworkStateAsync } from 'expo-network';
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

describe('a start without a network', () => {
  const start = () => {
    const first = Promise.withResolvers<{ isConnected: boolean }>();
    jest.mocked(getNetworkStateAsync).mockReturnValueOnce(first.promise);
    onlineManager.setOnline(true);
    connectQueriesToPhone();
    const say = jest.mocked(addNetworkStateListener).mock.lastCall?.[0];
    return {
      say,
      answer: (isConnected: boolean) => (first.resolve({ isConnected }), first.promise),
    };
  };

  it('is known, so the first network is news', async () => {
    const { say, answer } = start();
    await answer(false);
    expect(onlineManager.isOnline()).toBe(false);
    say?.({ isConnected: true });
    expect(onlineManager.isOnline()).toBe(true);
  });

  it('does not count any more when the network was faster than the answer', async () => {
    const { say, answer } = start();
    say?.({ isConnected: true });
    await answer(false);
    expect(onlineManager.isOnline()).toBe(true);
  });
});
