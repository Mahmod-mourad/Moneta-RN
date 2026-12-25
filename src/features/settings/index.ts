/** The only file of Settings that the rest of the app may import. */
import type { Language } from '@/core/language';

import { createPreferencesRepository, type KeyValueStorage } from './data/preferences-repository';
import { resolveLanguage } from './domain/preferences';
import type { ApplyAppearance } from './service/appearance-port';
import { createPreferencesState, type PreferencesState } from './service/preferences-state';

export { applyNativeAppearance } from './data/native-appearance';
export type { KeyValueStorage } from './data/preferences-repository';
export { SettingsProvider } from './presentation/settings-context';
export { SettingsScreen } from './presentation/SettingsScreen';

export interface SettingsPorts {
  storage: KeyValueStorage;
  applyAppearance: ApplyAppearance;
  /** The languages of the phone as tags, the preferred one first. */
  phoneLanguages: () => readonly string[];
}

export interface Settings extends PreferencesState {
  /** The language to show now, never "follow the phone". */
  language(): Language;
}

export function createSettings(ports: SettingsPorts): Settings {
  const repository = createPreferencesRepository(ports.storage);
  const state = createPreferencesState(repository, ports.applyAppearance);
  return {
    ...state,
    language: () => resolveLanguage(state.getPreferences().language, ports.phoneLanguages()),
  };
}
