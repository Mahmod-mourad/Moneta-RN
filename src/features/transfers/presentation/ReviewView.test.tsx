import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { BackHandler } from 'react-native';

import { AppError } from '@/core/app-error';

import type { SignerProblem } from '../service/ports';
import { press, showReview, typeInto } from '../test-screens';

it('makes one transfer of twenty quick taps on Confirm', async () => {
  const { bank, signer } = await showReview();
  const release = bank.hold();
  const { onClick } = screen.getByTestId('transfer-confirm').props as {
    onClick: (e: object) => void;
  };
  // All in one frame, before React can draw the button as busy.
  await act(() => {
    for (let tap = 0; tap < 20; tap += 1) onClick({});
  });
  release();
  expect(await screen.findByTestId('transfer-pending')).toHaveTextContent(/On its way/);
  expect([bank.sent.length, bank.transfers.size, signer.signed.length]).toEqual([1, 1, 1]);
});

it('tells the phone in words what is being approved', async () => {
  const { signer } = await showReview();
  await press('transfer-confirm');
  await screen.findByTestId('transfer-pending');
  expect(signer.prompts[0]).toEqual({
    title: 'Approve transfer',
    detail: expect.stringMatching(
      /€25\.00 to .Sam Weber., .*DE84 3704 0044 0000 0000 03/,
    ) as string,
    cancel: 'Cancel',
  });
});

it('needs a new confirmation after a change', async () => {
  const { bank } = await showReview();
  await press('transfer-edit');
  await typeInto('transfer-amount', '26.00');
  await press('transfer-continue');
  await screen.findByTestId('transfer-confirm');
  expect(screen.getByTestId('transfer-head')).toHaveTextContent(/€26\.00/);
  expect(bank.sent).toHaveLength(0);
  await press('transfer-confirm');
  await screen.findByTestId('transfer-pending');
  expect(bank.sent[0]?.review.quote.id).toBe('qt_2');
});

it('sends nothing when the form was opened again while the sheet was up', async () => {
  const { bank, signer, flow } = await showReview();
  signer.whileAsking = flow.backToForm;
  await press('transfer-confirm');
  expect(await screen.findByTestId('transfer-notice-changedWhileConfirming')).toBeOnTheScreen();
  expect(screen.getByTestId('transfer-amount')).toHaveProp('value', '25.00');
  expect(bank.sent).toHaveLength(0);
});

it.each<[SignerProblem, RegExp]>([
  ['cancelled', /You did not approve it, so nothing was sent/],
  ['lockedOut', /Too many tries/],
  ['failed', /The phone could not approve the transfer/],
])('says what to do after: %s', async (problem, words) => {
  const { bank, signer } = await showReview();
  signer.problem = problem;
  await press('transfer-confirm');
  expect(await screen.findByTestId('transfer-notice-notApproved')).toHaveTextContent(words);
  expect(screen.getByTestId('transfer-confirm')).toBeEnabled();
  expect(bank.sent).toHaveLength(0);
});

it('asks for the password once on a phone that the bank does not know', async () => {
  const { bank, signer } = await showReview();
  await press('transfer-edit');
  signer.key = null;
  await press('transfer-continue');
  expect(await screen.findByTestId('transfer-set-up')).toHaveTextContent(
    /Approve transfers on this phone/,
  );
  expect(screen.queryByTestId('transfer-confirm')).toBeNull();
  await typeInto('transfer-password', 'wrong');
  await press('transfer-set-up-submit');
  expect(await screen.findByText('The password is wrong.')).toBeOnTheScreen();
  await typeInto('transfer-password', bank.password);
  await press('transfer-set-up-submit');
  expect(await screen.findByTestId('transfer-confirm')).toBeOnTheScreen();
});

it('explains the password after a new face or finger', async () => {
  const { bank, signer } = await showReview();
  signer.problem = 'keyInvalidated';
  await press('transfer-confirm');
  expect(await screen.findByTestId('transfer-set-up')).toHaveTextContent(
    /A face or fingerprint was added to this phone/,
  );
  expect(bank.sent).toHaveLength(0);
});

it('offers no Confirm on a phone that cannot approve, and looks again when asked', async () => {
  const { signer } = await showReview();
  await press('transfer-edit');
  signer.keyProblem = 'notEnrolled';
  await press('transfer-continue');
  expect(await screen.findByTestId('transfer-unavailable')).toHaveTextContent(
    /Set up a face or fingerprint/,
  );
  expect(screen.queryByTestId('transfer-confirm')).toBeNull();
  signer.keyProblem = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByTestId('transfer-confirm')).toBeOnTheScreen();
});

it('shows it when the key is only good for development', async () => {
  const { signer } = await showReview();
  await press('transfer-edit');
  signer.key = { publicKey: 'spki-1', isForDevelopment: true };
  await press('transfer-continue');
  expect(await screen.findByTestId('development-key')).toHaveTextContent(/Development build/);
});

it('gets a new price when the old one ran out, and sends nothing for it', async () => {
  const { bank } = await showReview();
  bank.submits = [{ kind: 'conflict', isQuoteExpired: true }];
  await press('transfer-confirm');
  expect(await screen.findByTestId('transfer-notice-quoteExpired')).toHaveTextContent(
    /The price ran out/,
  );
  expect(bank.transfers.size).toBe(0);
});

it('says that it is offline, and that nothing was sent', async () => {
  const { phone, signer } = await showReview();
  phone.isOnline = false;
  await press('transfer-confirm');
  expect(await screen.findByTestId('transfer-notice-notSent')).toHaveTextContent(
    'You are offline. Nothing was sent. Connect, then confirm again.',
  );
  expect(signer.signed).toEqual([]);
});

it('says when the bank cannot be asked about the key', async () => {
  const { bank } = await showReview();
  bank.error = new AppError('offline');
  await press('transfer-confirm');
  expect(await screen.findByText(/The bank could not be reached/)).toBeOnTheScreen();
  expect(screen.queryByTestId('transfer-confirm')).toBeNull();
  bank.error = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByTestId('transfer-confirm')).toBeOnTheScreen();
  expect(bank.sent).toHaveLength(0);
});

it('goes back to the form with Back on Android, and leaves Back alone after that', async () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener');
  await showReview();
  const back = listen.mock.calls.at(-1)?.[1] as (() => boolean) | undefined;
  await waitFor(() => {
    expect(back?.()).toBe(true);
  });
  expect(await screen.findByTestId('transfer-amount')).toBeOnTheScreen();
  expect(back?.()).toBe(false);
});

it('leaves Back to the page that lies over it', async () => {
  const listen = jest.spyOn(BackHandler, 'addEventListener').mockClear();
  await showReview({ isInFront: false });
  expect(listen.mock.calls.filter(([name]) => name === 'hardwareBackPress')).toEqual([]);
});
