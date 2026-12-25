/** The only file of Settings that the rest of the app may import. */
import { createPreferencesRepository, type KeyValueStorage } from './data/preferences-repository';
import { createPreferencesState, type PreferencesState } from './service/preferences-state';

export type { KeyValueStorage } from './data/preferences-repository';
export {
  type Appearance,
  type Direction,
  directionOf,
  forcedScheme,
  type LanguageChoice,
  type Preferences,
  resolveLanguage,
} from './domain/preferences';
export { SettingsProvider, usePreferences } from './presentation/settings-context';
export { SettingsScreen, type SettingsScreenProps } from './presentation/SettingsScreen';
export type { PreferencesState } from './service/preferences-state';

export function createSettings({ storage }: { storage: KeyValueStorage }): PreferencesState {
  return createPreferencesState(createPreferencesRepository(storage));
}
