import type { LanguageChoice } from '../domain/preferences';
import type { ChangeResult, PreferencesRepository } from './preferences-repository';

export function changeLanguage(
  repository: PreferencesRepository,
  current: LanguageChoice,
  next: LanguageChoice,
): ChangeResult {
  if (current === next) return 'unchanged';
  try {
    repository.saveLanguage(next);
    return 'saved';
  } catch {
    return 'failed';
  }
}
