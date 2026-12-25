import type { Appearance, LanguageChoice, Preferences } from '../domain/preferences';
import type { ApplyAppearance } from './appearance-port';
import { changeAppearance } from './change-appearance';
import { changeLanguage } from './change-language';
import { loadPreferences } from './load-preferences';
import type { ChangeResult, PreferencesRepository } from './preferences-repository';

/** The current choices, for every part of the app that shows them. */
export interface PreferencesState {
  getPreferences(): Preferences;
  subscribe(listener: () => void): () => void;
  changeLanguage(language: LanguageChoice): ChangeResult;
  changeAppearance(appearance: Appearance): ChangeResult;
}

/** A choice changes here only after it was saved, so a restart never shows something else. */
export function createPreferencesState(
  repository: PreferencesRepository,
  applyAppearance: ApplyAppearance,
): PreferencesState {
  let current = loadPreferences(repository);
  applyAppearance(current.appearance);
  const listeners = new Set<() => void>();

  const apply = (result: ChangeResult, next: Partial<Preferences>): ChangeResult => {
    if (result !== 'saved') return result;
    current = { ...current, ...next };
    listeners.forEach((listener) => {
      listener();
    });
    return result;
  };

  return {
    getPreferences: () => current,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    changeLanguage: (language) =>
      apply(changeLanguage(repository, current.language, language), { language }),
    changeAppearance: (appearance) => {
      const result = changeAppearance(repository, current.appearance, appearance);
      if (result === 'saved') applyAppearance(appearance);
      return apply(result, { appearance });
    },
  };
}
