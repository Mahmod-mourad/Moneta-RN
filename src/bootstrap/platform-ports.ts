import { applyNativeAppearance, createNativeDirection } from '@/features/settings';

import type { AppPorts } from './create-app-dependencies';

/**
 * What the app is started with. Two ports are temporary until `expo-sqlite` and
 * `expo-localization` are installed:
 * - storage lives in memory, so a choice is forgotten when the app closes;
 * - the app does not restart itself, because a restart would forget the choice that caused it.
 *   With the SQLite store, pass `restartApp` to `createNativeDirection`.
 */
export function createPlatformPorts(): AppPorts {
  const memory = new Map<string, string>();
  return {
    storage: {
      get: (key) => memory.get(key) ?? null,
      set: (key, value) => {
        memory.set(key, value);
      },
    },
    applyAppearance: applyNativeAppearance,
    direction: createNativeDirection(null),
    // Hermes gives the phone's preferred locale here. `expo-localization` gives the whole list.
    phoneLanguages: () => [Intl.DateTimeFormat().resolvedOptions().locale],
  };
}
