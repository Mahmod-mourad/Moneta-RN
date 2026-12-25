import type { Appearance } from '../domain/preferences';
import type { ChangeResult, PreferencesRepository } from './preferences-repository';

export function changeAppearance(
  repository: PreferencesRepository,
  current: Appearance,
  next: Appearance,
): ChangeResult {
  if (current === next) return 'unchanged';
  try {
    repository.saveAppearance(next);
    return 'saved';
  } catch {
    return 'failed';
  }
}
