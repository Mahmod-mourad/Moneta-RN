import { readSize } from './amount-input';

it.each([
  ['', null],
  ['  ', null],
  ['12', 1200n],
  ['12.5', 1250n],
  ['12,50', 1250n],
  ['١٢٫٥٠', 1250n],
  ['-3', 'invalid'],
  ['1.234', 'invalid'],
  ['1,234.50', 'invalid'],
  ['abc', 'invalid'],
])('reads %j as %s', (text, size) => {
  expect(readSize(text, 'EUR')).toBe(size);
});
