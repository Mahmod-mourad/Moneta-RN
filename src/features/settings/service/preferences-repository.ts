import type { Appearance, LanguageChoice } from '../domain/preferences';

/**
 * Where the choices are kept. It answers at once, because the first frame after a launch needs the
 * language and its direction. Every method may throw when the storage fails.
 */
export interface PreferencesRepository {
  loadLanguage(): LanguageChoice | null;
  saveLanguage(language: LanguageChoice): void;
  loadAppearance(): Appearance | null;
  saveAppearance(appearance: Appearance): void;
}

export type ChangeResult = 'saved' | 'unchanged' | 'failed';
