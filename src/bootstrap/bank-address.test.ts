import { bankAddress } from './bank-address';

it('is the mock bank of this Mac in development', () => {
  expect(bankAddress(undefined, true)).toBe('http://localhost:3111');
  expect(bankAddress('http://192.168.1.5:3111', true)).toBe('http://192.168.1.5:3111');
});

it('needs TLS in a release', () => {
  expect(bankAddress('https://bank.test', false)).toBe('https://bank.test');
  for (const address of [undefined, '', 'http://bank.test', 'localhost:3111']) {
    expect(() => bankAddress(address, false)).toThrow('https://');
  }
});
