import { createSettings } from '.';

it('is built from its ports and remembers between two builds', () => {
  const map = new Map<string, string>();
  const ports = {
    storage: {
      get: (key: string) => map.get(key) ?? null,
      set: (key: string, value: string) => {
        map.set(key, value);
      },
    },
    applyAppearance: jest.fn(),
    direction: { isRtl: () => false, setRtl: jest.fn(), restart: null },
    phoneLanguages: () => ['ar-EG'],
  };
  expect(createSettings(ports).language()).toBe('ar');
  createSettings(ports).changeLanguage('en');
  const next = createSettings(ports);
  expect(next.getPreferences().language).toBe('en');
  expect(next.language()).toBe('en');
  expect(next.syncDirection(jest.fn())).toBe('in-sync');
});
