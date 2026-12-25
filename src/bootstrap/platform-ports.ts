import { getLocales } from 'expo-localization';
import Storage from 'expo-sqlite/kv-store';
import { AppState, I18nManager } from 'react-native';

import { applyNativeAppearance } from '@/features/settings';

import type { AppPorts } from './create-app-dependencies';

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
    onForeground: (listener) => {
      AppState.addEventListener('change', (state) => {
        if (state === 'active') listener();
      });
    },
  };
}
