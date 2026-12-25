import type { Appearance, LanguageChoice } from '../domain/preferences';
import type { PreferencesRepository } from './preferences-repository';

/** For tests. Set `broken` to make every call fail as a full disk would. */
export function createFakeRepository() {
  const fake = {
    language: null as LanguageChoice | null,
    appearance: null as Appearance | null,
    broken: false,
    saves: 0,
  };
  const check = () => {
    if (fake.broken) throw new Error('storage is broken');
  };
  const repository: PreferencesRepository = {
    loadLanguage: () => (check(), fake.language),
    loadAppearance: () => (check(), fake.appearance),
    saveLanguage: (language) => {
      check();
      fake.language = language;
      fake.saves += 1;
    },
    saveAppearance: (appearance) => {
      check();
      fake.appearance = appearance;
      fake.saves += 1;
    },
  };
  return Object.assign(fake, { repository });
}
