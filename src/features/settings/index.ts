/** The only file of Settings that the rest of the app may import. */
import type { Language } from '@/core/language';

import {
  createPreferencesRepository,
  createRestartMarker,
  type KeyValueStorage,
} from './data/preferences-repository';
import { resolveLanguage } from './domain/preferences';
import type { ApplyAppearance } from './service/appearance-port';
import type { DirectionPort } from './service/direction-ports';
import { createPreferencesState, type PreferencesState } from './service/preferences-state';
import { type DirectionOutcome, syncDirection } from './service/sync-direction';

export { applyNativeAppearance } from './data/native-appearance';
export { createNativeDirection, restartApp } from './data/native-direction';
export type { KeyValueStorage } from './data/preferences-repository';
export {
  type Appearance,
  type Direction,
  directionOf,
  type LanguageChoice,
  type Preferences,
} from './domain/preferences';
export { SettingsProvider, usePreferences } from './presentation/settings-context';
export { SettingsScreen, type SettingsScreenProps } from './presentation/SettingsScreen';
export type { ApplyAppearance } from './service/appearance-port';
export type { DirectionPort } from './service/direction-ports';
export type { PreferencesState } from './service/preferences-state';
export type { DirectionOutcome } from './service/sync-direction';

export interface SettingsPorts {
  storage: KeyValueStorage;
  applyAppearance: ApplyAppearance;
  direction: DirectionPort;
  /** The languages of the phone as tags, the preferred one first. */
  phoneLanguages: () => readonly string[];
}

export interface Settings extends PreferencesState {
  /** The language to show now, never "follow the phone". */
  language(): Language;
  syncDirection(onRestartFailed: () => void): DirectionOutcome;
}

export function createSettings(ports: SettingsPorts): Settings {
  const repository = createPreferencesRepository(ports.storage);
  const state = createPreferencesState(repository, ports.applyAppearance);
  const marker = createRestartMarker(ports.storage);
  const language = () => resolveLanguage(state.getPreferences().language, ports.phoneLanguages());
  return {
    ...state,
    language,
    syncDirection: (onRestartFailed) =>
      syncDirection({ native: ports.direction, marker }, language(), onRestartFailed),
  };
}
