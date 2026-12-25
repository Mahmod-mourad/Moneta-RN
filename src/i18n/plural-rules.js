/**
 * Hermes has no `Intl.PluralRules`, and without it i18next can only pick the forms `one` and
 * `other`, so Arabic would be wrong. The polyfill is loaded only where the API is missing.
 * A JavaScript file, so that `require` can be conditional.
 */
if (typeof Intl.PluralRules !== 'function') {
  require('intl-pluralrules/polyfill');
}
