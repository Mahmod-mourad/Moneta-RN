/** What a screen reader says, and whether a message is where the person looks. */
import { fireEvent, screen, within } from '@testing-library/react-native';
import { TextInput } from 'react-native';

import { AppError } from '@/core/app-error';
import { Money } from '@/core/money';
import { listenToAnnouncements } from '@/design-system/test-announcements';

import { testReceipt } from '../domain/test-transfer';
import { fillForm, press, settle, showReview, showTransfer, typeInto } from '../test-screens';

/** True when `first` is drawn above `second`. */
function isAbove(first: string, second: string): boolean {
  const drawn = JSON.stringify(screen.toJSON());
  const [top, bottom] = [first, second].map((id) => drawn.indexOf(`"testID":"${id}"`));
  expect([top, bottom]).not.toContain(-1);
  return Number(top) < Number(bottom);
}

/** The fields that are given the keyboard from now on. All fields of a test share one `focus`. */
function listenToFocus(): () => unknown[] {
  const { focus } = (TextInput as unknown as { prototype: { focus: jest.Mock } }).prototype;
  focus.mockClear();
  return () =>
    focus.mock.contexts.map((field) => (field as { props: { testID?: string } }).props.testID);
}

it('reads the review once when it opens, and says when it is being sent', async () => {
  const said = listenToAnnouncements();
  const { bank } = await showReview();
  const reviews = () => said().filter((text) => /^€25\.00 to .*Sam Weber/.test(text));
  expect(reviews()).toHaveLength(1);
  const release = bank.hold();
  await press('transfer-confirm');
  expect(said()).not.toContain('Sending your transfer');
  release();
  await screen.findByTestId('transfer-pending');
  expect(said().filter((text) => text === 'Sending your transfer')).toHaveLength(1);
  expect(reviews()).toHaveLength(1);
});

it('spells the IBAN, as an element of its own', async () => {
  await showReview();
  expect(
    screen.getByLabelText('D E 8 4, 3 7 0 4, 0 0 4 4, 0 0 0 0, 0 0 0 0, 0 3'),
  ).toHaveTextContent(/DE84 3704/);
});

it('says next to Confirm that the price is a new one', async () => {
  const { bank } = await showReview();
  bank.submits = [{ kind: 'conflict', isQuoteExpired: true }];
  await press('transfer-confirm');
  await screen.findByTestId('transfer-notice-quoteExpired');
  expect(isAbove('transfer-debit', 'transfer-notice-quoteExpired')).toBe(true);
  expect(isAbove('transfer-notice-quoteExpired', 'transfer-confirm')).toBe(true);
});

it.each([true, false])('does not speak of a new price when there is none', async (isExpired) => {
  const { bank } = await showReview();
  bank.submits = [{ kind: 'conflict', isQuoteExpired: isExpired }];
  bank.quote = () => Promise.reject(new AppError('timeout'));
  await press('transfer-confirm');
  expect(await screen.findByTestId('transfer-notice-noNewPrice')).toHaveTextContent(
    /The old price does not count any more\. Nothing was sent\. Tap Continue/,
  );
  expect(isAbove('transfer-notice-noNewPrice', 'transfer-from-acc_main')).toBe(true);
});

it('says next to Continue why there is no price', async () => {
  const { bank } = await showTransfer();
  bank.error = new AppError('offline');
  await fillForm();
  await press('transfer-continue');
  await screen.findByTestId('transfer-notice-quoteFailed');
  expect(isAbove('transfer-reference', 'transfer-notice-quoteFailed')).toBe(true);
});

it('takes the message away from a field that is corrected, and from no other', async () => {
  await showTransfer();
  await screen.findByTestId('transfer-from-acc_main');
  await press('transfer-continue');
  expect(screen.getByText('Enter the name of the recipient.')).toBeOnTheScreen();
  await typeInto('transfer-name', 'S');
  expect(screen.queryByText('Enter the name of the recipient.')).toBeNull();
  expect(screen.getByText('Enter an amount.')).toBeOnTheScreen();
});

it('keeps the other messages when the account is not in euros', async () => {
  const accounts = [{ id: 'acc_main', name: 'Main', balance: Money.of(9900n, 'USD') }];
  await showTransfer({ accounts });
  await screen.findByTestId('transfer-from-acc_main');
  await press('transfer-continue');
  await typeInto('transfer-name', 'S');
  expect(screen.getByText('Enter an amount.')).toBeOnTheScreen();
});

it('moves to the first field that is wrong', async () => {
  const focused = listenToFocus();
  await showTransfer();
  await screen.findByTestId('transfer-from-acc_main');
  await typeInto('transfer-name', 'Sam Weber');
  await press('transfer-continue');
  expect(focused()).toEqual(['transfer-iban']);
});

it('says it again when the phone still has no finger', async () => {
  const said = listenToAnnouncements();
  const { signer } = await showReview();
  signer.keyProblem = 'notEnrolled';
  await press('transfer-confirm');
  const notice = await screen.findByTestId('transfer-unavailable');
  const count = () => said().filter((text) => text.startsWith('Set up a face')).length;
  expect(count()).toBe(1);
  await fireEvent.press(within(notice).getByRole('button', { name: 'Try again' }));
  await settle();
  expect(count()).toBe(2);
});

it('does not call it refused when the bank turned it down later', async () => {
  const { bank } = await showReview();
  bank.submits = [{ kind: 'accepted', receipt: testReceipt('failed') }];
  await press('transfer-confirm');
  expect(await screen.findByTestId('transfer-failed')).toHaveTextContent(
    /did not go through.*turned it down after it was sent.*back in your account/,
  );
  // Nothing leaves the account in the end.
  expect(screen.queryByTestId('transfer-debit')).toBeNull();
});
