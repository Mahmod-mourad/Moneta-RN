/**
 * Hermes has no `Intl.PluralRules`, so it is removed here before the app's i18n is loaded. Node's
 * own rules would hide a missing polyfill.
 */
type Polyfilled = typeof Intl.PluralRules & { polyfill?: boolean };

const intl = Intl as unknown as { PluralRules?: Polyfilled };
const ofNode = intl.PluralRules;

beforeAll(() => {
  delete intl.PluralRules;
});

afterAll(() => {
  intl.PluralRules = ofNode as Polyfilled;
});

const load = () => jest.requireActual<typeof import('./create-i18n')>('./create-i18n');

it('puts the polyfill in place where the API is missing', () => {
  load();
  expect(intl.PluralRules?.polyfill).toBe(true);
});

it.each([
  [0, 'لا توجد عناصر'],
  [1, 'عنصر واحد'],
  [2, 'عنصران'],
  [3, '3 عناصر'],
  [11, '11 عنصرًا'],
  [100, '100 عنصر'],
])('writes the Arabic form for %s', (count, expected) => {
  const { createI18n } = load();
  expect(createI18n('ar').t('gallery.items', { count })).toBe(expected);
});

it.each([
  [1, '1 item'],
  [3, '3 items'],
])('writes the English form for %s', (count, expected) => {
  const { createI18n } = load();
  expect(createI18n('en').t('gallery.items', { count })).toBe(expected);
});

it('starts in the language it is given, and changes without a promise to wait for', () => {
  const { createI18n } = load();
  const instance = createI18n('ar');
  expect(instance.t('settings.language.title')).toBe('اللغة');
  void instance.changeLanguage('en');
  expect(instance.t('settings.language.title')).toBe('Language');
});
