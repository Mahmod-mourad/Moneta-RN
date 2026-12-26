import { searchText } from './search-text';

it.each([
  ['  cafe ', 'cafe'],
  ['   ', ''],
  ['a'.repeat(64), 'a'.repeat(64)],
  ['a'.repeat(65), 'a'.repeat(64)],
  [`${'a'.repeat(60)}    b`, 'a'.repeat(60)],
  [`${'a'.repeat(62)}🍕`, `${'a'.repeat(62)}🍕`],
  [`${'a'.repeat(63)}🍕`, 'a'.repeat(63)],
])('looks for "%s" as "%s"', (typed, text) => {
  expect(searchText(typed)).toBe(text);
});
