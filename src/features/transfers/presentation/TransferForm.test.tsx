import { fireEvent, screen } from '@testing-library/react-native';

import { AppError } from '@/core/app-error';
import { listenToAnnouncements } from '@/design-system/test-announcements';

import { fillForm, press, settle, showReview, showTransfer, typeInto } from '../test-screens';

it('starts from the first account, in its currency', async () => {
  await showTransfer();
  expect(await screen.findByTestId('transfer-from-acc_main')).toBeChecked();
  expect(screen.getByTestId('transfer-from-acc_main')).toHaveTextContent(/Main.*€1,250\.50/);
  expect(screen.getByRole('button', { name: 'Currency: EUR' })).toBeOnTheScreen();
});

it('takes the currency of the account that is chosen, until another one is', async () => {
  await showTransfer();
  await screen.findByTestId('transfer-from-acc_travel');
  await press('transfer-from-acc_travel');
  expect(screen.getByRole('button', { name: 'Currency: USD' })).toBeOnTheScreen();
  await press('transfer-currency');
  await press('currency-EGP');
  expect(await screen.findByRole('button', { name: 'Currency: EGP' })).toBeOnTheScreen();
  expect(screen.getByTestId('transfer-from-acc_travel')).toBeChecked();
});

it('names every wrong field and asks the bank for nothing', async () => {
  const said = listenToAnnouncements();
  const { bank } = await showTransfer();
  await screen.findByTestId('transfer-from-acc_main');
  await typeInto('transfer-iban', 'DE00 1234');
  await press('transfer-continue');
  const words = [
    'Enter the name of the recipient.',
    'This IBAN is not right. Check it against the original.',
    'Enter an amount.',
  ];
  words.forEach((text) => {
    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(said()).toContain(text);
  });
  expect(bank.log).toEqual([]);
});

it('gets a price and shows what will be sent', async () => {
  await showReview();
  expect(screen.getByTestId('transfer-head')).toHaveTextContent(
    /€25\.00.*To .Sam Weber.*DE84 3704 0044 0000 0000 03/,
  );
  expect(screen.getByTestId('transfer-debit')).toHaveTextContent(/€25\.00/);
});

it('says why there is no price, and keeps what was typed', async () => {
  const { bank } = await showTransfer();
  bank.error = new AppError('offline');
  await fillForm();
  await press('transfer-continue');
  expect(await screen.findByTestId('transfer-notice-quoteFailed')).toHaveTextContent(
    /There is no price yet\. The bank could not be reached/,
  );
  expect(screen.getByTestId('transfer-name')).toHaveProp('value', 'Sam Weber');
});

it('keeps the saved accounts when the balances are old, and says so', async () => {
  await showTransfer({ error: new AppError('offline') });
  expect(await screen.findByText(/The bank could not be reached/)).toBeOnTheScreen();
  expect(screen.getByTestId('transfer-from-acc_main')).toBeOnTheScreen();
});

it('asks again for the accounts when there are none on this phone', async () => {
  const { accounts } = await showTransfer({ isSaved: false, error: new AppError('timeout') });
  expect(await screen.findByText('The bank took too long to answer. Try again.')).toBeOnTheScreen();
  accounts.error = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByTestId('transfer-from-acc_main')).toBeOnTheScreen();
});

it('says that there is nothing to send from', async () => {
  await showTransfer({ accounts: [] });
  expect(await screen.findByRole('header', { name: 'No accounts' })).toBeOnTheScreen();
});

it('is in Arabic too', async () => {
  await showTransfer({ language: 'ar' });
  expect(await screen.findByText('اسم المستلم')).toBeOnTheScreen();
});

it('keeps the form when the price arrives while a currency is chosen', async () => {
  const { bank } = await showTransfer();
  await fillForm();
  const release = bank.hold();
  await press('transfer-continue');
  await press('transfer-currency');
  release();
  await settle();
  await press('currency-USD');
  expect(await screen.findByTestId('transfer-name')).toHaveProp('value', 'Sam Weber');
  expect(screen.getByTestId('transfer-amount')).toHaveProp('value', '25.00');
  expect(screen.getByRole('button', { name: 'Currency: USD' })).toBeOnTheScreen();
});
