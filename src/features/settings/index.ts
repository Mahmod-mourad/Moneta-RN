/** The only file of Settings that the rest of the app may import. */
import { createPreferencesRepository, type KeyValueStorage } from './data/preferences-repository';
import type { ApplyAppearance } from './service/appearance-port';
import { createPreferencesState, type PreferencesState } from './service/preferences-state';

export { applyNativeAppearance } from './data/native-appearance';
export type { KeyValueStorage } from './data/preferences-repository';
export {
  type Appearance,
  type Direction,
  directionOf,
  type LanguageChoice,
  type Preferences,
  resolveLanguage,
} from './domain/preferences';
export { SettingsProvider, usePreferences } from './presentation/settings-context';
export { SettingsScreen, type SettingsScreenProps } from './presentation/SettingsScreen';
export type { ApplyAppearance } from './service/appearance-port';
export type { PreferencesState } from './service/preferences-state';

export function createSettings(ports: {
  storage: KeyValueStorage;
  applyAppearance: ApplyAppearance;
}): PreferencesState {
  return createPreferencesState(createPreferencesRepository(ports.storage), ports.applyAppearance);
}
