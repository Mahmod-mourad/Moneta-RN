/** Ported from the iOS app, `SettingsTests.swift`: `AppLanguageTests`. German waits for module 11. */
import {
  directionOf,
  forcedScheme,
  parseAppearance,
  parseLanguageChoice,
  resolveLanguage,
} from './preferences';

it('arabicIsRightToLeft', () => {
  expect(directionOf('ar')).toBe('rtl');
});

it('englishIsLeftToRight', () => {
  expect(directionOf('en')).toBe('ltr');
});

it.each(['en', 'ar'] as const)('explicitLanguagesUseTheirOwnLocale: %s', (language) => {
  expect(resolveLanguage(language, ['fr-FR'])).toBe(language);
});

it.each([
  [['ar-EG', 'en-US'], 'ar'],
  [['en-GB', 'ar'], 'en'],
  [['fr-FR', 'ar-SA'], 'ar'],
  [['AR_eg'], 'ar'],
  [['fr-FR', 'de-DE'], 'en'],
  [['arc'], 'en'],
  [[], 'en'],
] as const)('follows the first language of the phone %j that the app has: %s', (tags, expected) => {
  expect(resolveLanguage('system', tags)).toBe(expected);
});

it.each(['system', 'en', 'ar'])('reads the saved language %s', (saved) => {
  expect(parseLanguageChoice(saved)).toBe(saved);
});

it.each(['system', 'light', 'dark'])('reads the saved appearance %s', (saved) => {
  expect(parseAppearance(saved)).toBe(saved);
});

it.each(['klingon', '', 'EN', null])('returnsNilForGarbage: %j', (saved) => {
  expect(parseLanguageChoice(saved)).toBeNull();
  expect(parseAppearance(saved)).toBeNull();
});

it('forces a scheme only when the person chose one', () => {
  expect(forcedScheme('system')).toBeUndefined();
  expect(forcedScheme('light')).toBe('light');
  expect(forcedScheme('dark')).toBe('dark');
});
