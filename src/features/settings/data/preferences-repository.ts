import { parseAppearance, parseLanguageChoice } from '../domain/preferences';
import type { PreferencesRepository } from '../service/preferences-repository';

/** The part of a key-value store that Settings uses. It answers at once, without a promise. */
export interface KeyValueStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

const LANGUAGE_KEY = 'settings.language';
const APPEARANCE_KEY = 'settings.appearance';

/** The choices are not secrets, so they stay out of the Keychain and the Keystore. */
export function createPreferencesRepository(storage: KeyValueStorage): PreferencesRepository {
  return {
    loadLanguage: () => parseLanguageChoice(storage.get(LANGUAGE_KEY)),
    saveLanguage: (language) => {
      storage.set(LANGUAGE_KEY, language);
    },
    loadAppearance: () => parseAppearance(storage.get(APPEARANCE_KEY)),
    saveAppearance: (appearance) => {
      storage.set(APPEARANCE_KEY, appearance);
    },
  };
}
