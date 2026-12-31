/** The rules that a transfer has to pass before it gets a price. The bank checks them again. */
import { readSize } from '@/core/amount-input';
import { Money } from '@/core/money';
import { withoutInvisibleMarks } from '@/core/typed-text';

import { checkIban } from './iban';
import type { TransferDraft, ValidTransfer } from './transfer-draft';

export const LONGEST_NAME = 70;
export const LONGEST_REFERENCE = 140;
/** 999,999,999.99, the most that the bank reads. */
const LARGEST_AMOUNT = 99_999_999_999n;

export type FieldIssue =
  | 'accountMissing'
  | 'amountMissing'
  | 'amountInvalid'
  | 'amountZero'
  | 'amountTooLarge'
  | 'nameMissing'
  | 'nameInvalid'
  | 'ibanMissing'
  | 'ibanInvalid'
  | 'referenceInvalid';

export type TransferField = 'account' | 'amount' | 'name' | 'iban' | 'reference';
/** What is wrong with each field. Never what was typed. */
export type FieldIssues = Partial<Record<TransferField, FieldIssue>>;

export type Checked = { readonly transfer: ValidTransfer } | { readonly issues: FieldIssues };

const CONTROL = /\p{Cc}/u;

const clean = (text: string): string => withoutInvisibleMarks(text).trim();
const isTooLong = (text: string, longest: number): boolean =>
  Array.from(text).length > longest || CONTROL.test(text);

function checkAmount({ amountText, currency }: TransferDraft): Money | FieldIssue {
  const size = readSize(clean(amountText), currency);
  if (size === null) return 'amountMissing';
  if (size === 'invalid') return 'amountInvalid';
  if (size === 0n) return 'amountZero';
  return size > LARGEST_AMOUNT ? 'amountTooLarge' : Money.of(size, currency);
}

function nameIssue(name: string): FieldIssue | null {
  if (name === '') return 'nameMissing';
  return isTooLong(name, LONGEST_NAME) ? 'nameInvalid' : null;
}

const PARTS: Record<TransferField, readonly (keyof TransferDraft)[]> = {
  account: ['fromAccountId'],
  amount: ['amountText', 'currency'],
  name: ['recipientName'],
  iban: ['ibanText'],
  reference: ['reference'],
};

/** What was said about a field does not count any more once somebody changes it. */
export function withoutCorrected(
  issues: FieldIssues,
  before: TransferDraft,
  after: TransferDraft,
): FieldIssues {
  const kept = Object.entries(issues).filter(([field]) =>
    PARTS[field as TransferField].every((part) => before[part] === after[part]),
  );
  return Object.fromEntries(kept);
}

export function checkTransfer(draft: TransferDraft): Checked {
  const amount = checkAmount(draft);
  const recipientName = clean(draft.recipientName);
  const wrongName = nameIssue(recipientName);
  const typedIban = clean(draft.ibanText);
  const account = checkIban(typedIban);
  const reference = clean(draft.reference);
  const issues: FieldIssues = {
    ...(draft.fromAccountId === '' ? { account: 'accountMissing' } : {}),
    ...(typeof amount === 'string' ? { amount } : {}),
    ...(wrongName === null ? {} : { name: wrongName }),
    ...('problem' in account ? { iban: typedIban === '' ? 'ibanMissing' : 'ibanInvalid' } : {}),
    ...(isTooLong(reference, LONGEST_REFERENCE) ? { reference: 'referenceInvalid' } : {}),
  };
  if (typeof amount === 'string' || 'problem' in account || Object.keys(issues).length > 0) {
    return { issues };
  }
  const { fromAccountId } = draft;
  return { transfer: { fromAccountId, amount, recipientName, iban: account.iban, reference } };
}
