/** Ported from the iOS app, `SettingsTests.swift`: `AppLanguageTests`. German waits for module 11. */
import { parseAppearance, parseLanguageChoice, resolveLanguage } from './preferences';

it.each(['en', 'ar'] as const)(
  'shows a chosen language whatever the phone speaks: %s',
  (language) => {
    expect(resolveLanguage(language, ['fr-FR'])).toBe(language);
  },
);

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

it.each(['klingon', '', 'EN', null])('does not know %j', (saved) => {
  expect(parseLanguageChoice(saved)).toBeNull();
  expect(parseAppearance(saved)).toBeNull();
});
