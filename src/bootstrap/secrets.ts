import {
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  deleteItemAsync,
  getItem,
  getItemAsync,
  setItem,
  setItemAsync,
} from 'expo-secure-store';

import type { SecretStore } from '@/features/auth';

/**
 * Readable after the first unlock, because work in the background may need it while the phone is
 * locked. Never in a backup, and never on another phone.
 */
const OPTIONS = { keychainAccessible: AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export const secrets: SecretStore = {
  get: (key) => getItemAsync(key, OPTIONS),
  set: (key, value) => setItemAsync(key, value, OPTIONS),
  remove: (key) => deleteItemAsync(key, OPTIONS),
  getSync: (key) => getItem(key, OPTIONS),
  setSync: (key, value) => {
    setItem(key, value, OPTIONS);
  },
};
