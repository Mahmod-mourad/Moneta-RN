/** Ported from the iOS app, `SettingsTests.swift`: `UserDefaultsRepositoryTests`. */
import { createPreferencesRepository } from './preferences-repository';

function createStorage(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    get: (key: string) => map.get(key) ?? null,
    set: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

it('reads back the language it saved', () => {
  const storage = createStorage();
  const repository = createPreferencesRepository(storage);
  repository.saveLanguage('en');
  repository.saveAppearance('dark');
  expect(repository.loadLanguage()).toBe('en');
  expect(repository.loadAppearance()).toBe('dark');
  expect(Object.fromEntries(storage.map)).toEqual({
    'settings.language': 'en',
    'settings.appearance': 'dark',
  });
});

it('reads a value it does not know as nothing', () => {
  const repository = createPreferencesRepository(
    createStorage({ 'settings.language': 'klingon', 'settings.appearance': 'sepia' }),
  );
  expect(repository.loadLanguage()).toBeNull();
  expect(repository.loadAppearance()).toBeNull();
});

it('has nothing to say before the first save', () => {
  const repository = createPreferencesRepository(createStorage());
  expect(repository.loadLanguage()).toBeNull();
  expect(repository.loadAppearance()).toBeNull();
});
