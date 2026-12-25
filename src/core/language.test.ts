/** Ported from the iOS app, `SettingsTests.swift`: `AppLanguageTests`. German waits for module 11. */
import { directionOf, LANGUAGES } from './language';

it('arabicIsRightToLeft, and no other language of the app is', () => {
  expect(LANGUAGES.filter((language) => directionOf(language) === 'rtl')).toEqual(['ar']);
});
