import { isTransferId, transferIdIn } from './transfer-link';

it.each([
  ['moneta://transfers/trf_00001', 'trf_00001'],
  ['monetarn://transfers/trf_0199-ab', 'trf_0199-ab'],
  ['moneta://transfers/', null],
  ['moneta://transfers/trf_', null],
  ['moneta://transfers/acc_main', null],
  ['moneta://transfers/trf_1/more', null],
  ['moneta://transfers/trf_1?amount=5', null],
  ['moneta://transfers/trf_1%2F..%2Fsettings', null],
  ['moneta://transfer/trf_1', null],
  ['https://transfers/trf_1', null],
  [`moneta://transfers/trf_${'a'.repeat(65)}`, null],
])('finds the transfer in %s', (link, id) => {
  expect(transferIdIn(link)).toBe(id);
});

it('takes nothing but an id of the bank', () => {
  expect([isTransferId('trf_1'), isTransferId('trf_1\n'), isTransferId('../me')]).toEqual([
    true,
    false,
    false,
  ]);
});
