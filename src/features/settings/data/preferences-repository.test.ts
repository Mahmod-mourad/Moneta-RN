/** Ported from the iOS app, `SettingsTests.swift`: `UserDefaultsRepositoryTests`. */
import { createPreferencesRepository, createRestartMarker } from './preferences-repository';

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

it('roundTripsALanguage', () => {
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

it('returnsNilForGarbage', () => {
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

it('keeps the direction it restarted for, and forgets it', () => {
  const marker = createRestartMarker(createStorage());
  expect(marker.load()).toBeNull();
  marker.save('rtl');
  expect(marker.load()).toBe('rtl');
  marker.save(null);
  expect(marker.load()).toBeNull();
});
