import { createSettings } from '.';

it('is built from a key-value storage and remembers between two builds', () => {
  const map = new Map<string, string>();
  const storage = {
    get: (key: string) => map.get(key) ?? null,
    set: (key: string, value: string) => {
      map.set(key, value);
    },
  };
  createSettings({ storage, applyAppearance: jest.fn() }).changeLanguage('ar');
  expect(createSettings({ storage, applyAppearance: jest.fn() }).getPreferences().language).toBe(
    'ar',
  );
});
