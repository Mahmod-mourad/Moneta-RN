import type { Preferences } from '../domain/preferences';
import type { PreferencesRepository } from './preferences-repository';

/**
 * A choice of looks and language is not worth stopping the app for, so a storage that cannot be
 * read counts as nothing saved.
 */
function readOr<T>(read: () => T | null, fallback: T): T {
  try {
    return read() ?? fallback;
  } catch {
    return fallback;
  }
}

export function loadPreferences(repository: PreferencesRepository): Preferences {
  return {
    language: readOr(() => repository.loadLanguage(), 'system'),
    appearance: readOr(() => repository.loadAppearance(), 'system'),
  };
}
