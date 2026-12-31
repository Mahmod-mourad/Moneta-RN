import { onlineManager } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import Constants from 'expo-constants';
import { getLocales } from 'expo-localization';
import Storage from 'expo-sqlite/kv-store';
import { AppState, type AppStateStatus, I18nManager, Platform } from 'react-native';

import { applyNativeAppearance } from '@/features/settings';
import { elapsedMs, setPrivacyCover, uncover } from '@modules/moneta-device';

import { bankAddress } from './bank-address';
import { createBankInApp } from './bank-in-app';
import type { AppPorts } from './create-app-dependencies';
import { listenForErrors } from './listen-for-errors';
import { ownerDevice } from './owner-device';
import { personFile } from './person-file';
import { secrets } from './secrets';
import { sentTransferFile } from './sent-transfer-file';
import { signer } from './signer';
import { writeToConsole } from './write-to-console';

const onAppState = (wanted: AppStateStatus) => (listener: () => void) => {
  AppState.addEventListener('change', (state) => {
    if (state === wanted) listener();
  });
};

const reporting: Pick<AppPorts, 'about' | 'onUncaughtError'> = {
  about: {
    app: Constants.expoConfig?.version ?? 'unknown',
    system: `${Platform.OS} ${String(Platform.Version)}`,
  },
  onUncaughtError: listenForErrors,
};

const connection: Pick<AppPorts, 'isOnline' | 'onReconnect'> = {
  isOnline: () => onlineManager.isOnline(),
  onReconnect: (listener) => {
    onlineManager.subscribe((isOnline) => {
      if (isOnline) listener();
    });
  },
};

/** The demo sends nothing out of the phone, so its address leads nowhere on purpose. */
const bank = (): Pick<AppPorts, 'bank' | 'isDemo'> =>
  createBankInApp === null
    ? {
        isDemo: false,
        bank: {
          baseUrl: bankAddress(process.env.EXPO_PUBLIC_BANK_URL, __DEV__),
          newId: randomUUID,
          ...(__DEV__ ? { log: writeToConsole } : {}),
        },
      }
    : {
        isDemo: true,
        bank: { baseUrl: 'https://demo.invalid', newId: randomUUID, fetch: createBankInApp() },
      };

/** What the app is started with on a phone. */
export function createPlatformPorts(): AppPorts {
  return {
    storage: {
      get: (key) => Storage.getItemSync(key),
      set: (key, value) => {
        Storage.setItemSync(key, value);
      },
    },
    applyAppearance: applyNativeAppearance,
    applyDirection: (direction) => {
      // For what React Native draws outside our outermost view. Both are needed: allowing alone
      // follows the phone, and forcing alone cannot force left to right.
      I18nManager.allowRTL(direction === 'rtl');
      I18nManager.forceRTL(direction === 'rtl');
    },
    phoneLanguages: () => getLocales().map((locale) => locale.languageTag),
    onForeground: onAppState('active'),
    onBackground: (listener) => {
      onAppState('background')(listener);
      // A person can leave while the app still starts, before anybody listens.
      if (AppState.currentState === 'background') listener();
    },
    secrets,
    personFile,
    sentTransferFile,
    signer,
    ...connection,
    owner: ownerDevice,
    elapsedMs,
    coverInAppSwitcher: (isOn) => void setPrivacyCover(isOn),
    // One frame puts the lock screen on, the next one is drawn after it.
    uncover: () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => void uncover());
      });
    },
    ...reporting,
    ...bank(),
  };
}
