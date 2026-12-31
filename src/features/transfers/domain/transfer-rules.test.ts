import { testDraft } from './test-transfer';
import { checkTransfer, type FieldIssue, type TransferField } from './transfer-rules';

it('reads what was typed, without the spaces and marks of a paste', () => {
  const draft = testDraft({
    amountText: ' ١٢٫٥٠ ',
    recipientName: '\u200f سام ويبر \u2069',
    ibanText: '\u202ade84 3704 0044 0000 0000 03',
    reference: '  ',
  });
  const checked = checkTransfer(draft);
  if ('issues' in checked) throw new Error(JSON.stringify(checked.issues));
  const { amount, ...rest } = checked.transfer;
  expect(amount.toDecimalString()).toBe('12.50');
  expect(rest).toEqual({
    fromAccountId: 'acc_main',
    recipientName: 'سام ويبر',
    iban: 'DE84370400440000000003',
    reference: '',
  });
});

it.each<[Parameters<typeof testDraft>[0], TransferField, FieldIssue]>([
  [{ fromAccountId: '' }, 'account', 'accountMissing'],
  [{ amountText: ' ' }, 'amount', 'amountMissing'],
  [{ amountText: '1.234' }, 'amount', 'amountInvalid'],
  [{ amountText: '-5' }, 'amount', 'amountInvalid'],
  [{ amountText: '0.00' }, 'amount', 'amountZero'],
  [{ amountText: '1000000000' }, 'amount', 'amountTooLarge'],
  [{ recipientName: '\u200f' }, 'name', 'nameMissing'],
  [{ recipientName: 'a'.repeat(71) }, 'name', 'nameInvalid'],
  [{ recipientName: 'Sam\u0007' }, 'name', 'nameInvalid'],
  [{ ibanText: '' }, 'iban', 'ibanMissing'],
  [{ ibanText: 'DE84370400440000000004' }, 'iban', 'ibanInvalid'],
  [{ reference: 'a'.repeat(141) }, 'reference', 'referenceInvalid'],
])('%j has a problem in %s: %s', (changes, field, issue) => {
  expect(checkTransfer(testDraft(changes))).toEqual({ issues: { [field]: issue } });
});

it('takes the longest and largest that the bank reads', () => {
  const draft = testDraft({
    amountText: '999999999.99',
    recipientName: 'a'.repeat(70),
    reference: 'a'.repeat(140),
  });
  expect(checkTransfer(draft)).toHaveProperty('transfer');
});

it('names every wrong field at once', () => {
  const draft = testDraft({ amountText: '', recipientName: '', ibanText: '' });
  expect(checkTransfer(draft)).toEqual({
    issues: { amount: 'amountMissing', name: 'nameMissing', iban: 'ibanMissing' },
  });
});
