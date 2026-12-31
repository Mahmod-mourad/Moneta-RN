/** Ported from IBANTests.swift. The valid ones are the public examples of the IBAN registry. */
import { checkIban, groupIban } from './iban';

it.each([
  'DE89370400440532013000',
  'GB82WEST12345698765432',
  'AE070331234567890123456',
  'SA0380000000608010167519',
  'EG380019000500000000263180002',
])('accepts %s', (iban) => {
  expect(checkIban(iban)).toEqual({ iban });
});

it.each(['DE٨٩٣٧٠٤٠٠٤٤٠٥٣٢٠١٣٠٠٠', 'DE۸۹۳۷۰۴۰۰۴۴۰۵۳۲۰۱۳۰۰۰'])(
  'reads the digits of an Arabic or Persian text: %s',
  (text) => {
    expect(checkIban(text)).toEqual({ iban: 'DE89370400440532013000' });
  },
);

it('ignores spaces and small letters', () => {
  const iban = 'DE89370400440532013000';
  expect(checkIban(' de89 3704 0044 0532 0130 00 ')).toEqual({ iban });
  expect(groupIban(iban)).toBe('DE89 3704 0044 0532 0130 00');
  expect(groupIban('AE070331')).toBe('AE07 0331');
});

it.each([
  ['DE89370400440532013001', 'invalidChecksum'],
  ['DE88370400440532013000', 'invalidChecksum'],
  // Two digits in the wrong order.
  ['GB82WEST12345698765423', 'invalidChecksum'],
  ['', 'invalidLength'],
  ['DE8937040044', 'invalidLength'],
  ['DE89370400440532013000000000000000000', 'invalidLength'],
  ['DE89-3704-0044-0532-0130-00', 'invalidCharacters'],
  ['1289370400440532013000', 'invalidCharacters'],
  ['DEAB370400440532013000', 'invalidCharacters'],
  ['DE89370400440532ß13000', 'invalidCharacters'],
])('refuses %s: %s', (text, problem) => {
  expect(checkIban(text)).toEqual({ problem });
});
