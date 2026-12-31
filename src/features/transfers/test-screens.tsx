/** For tests: the transfer tab, with a bank and a phone in memory. */
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';

import { createTestQueryClient } from '@/api/test-query-client';
import type { AppError } from '@/core/app-error';
import type { Language } from '@/core/language';
import { Money } from '@/core/money';
import { createI18n } from '@/i18n/create-i18n';

import { MOMENT } from './domain/test-transfer';
import { CurrencyScreen } from './presentation/CurrencyScreen';
import { TransfersProvider } from './presentation/transfers-context';
import { TransferScreen } from './presentation/TransferScreen';
import { createTestFlow } from './service/fake-ports';
import type { TransferAccount, TransferAccounts } from './service/ports';

const ACCOUNTS: readonly TransferAccount[] = [
  { id: 'acc_main', name: 'Main', balance: Money.of(125050n, 'EUR') },
  { id: 'acc_travel', name: 'Travel', balance: Money.of(9900n, 'USD') },
];

interface Start {
  language?: Language;
  accounts?: readonly TransferAccount[];
  /** False when the bank was never asked on this phone. */
  isSaved?: boolean;
  /** Why the accounts cannot be brought up to date. */
  error?: AppError | null;
  /** False while another page lies over the tab. */
  isInFront?: boolean;
}

/** The accounts feature. `isSaved` and `error` can be changed while the screen is open. */
class FakeAccounts implements TransferAccounts {
  isSaved: boolean;
  error: AppError | null;
  private readonly accounts: readonly TransferAccount[];

  constructor({ accounts = ACCOUNTS, isSaved = true, error = null }: Start) {
    this.accounts = accounts;
    this.isSaved = isSaved;
    this.error = error;
  }

  saved = () => {
    const { accounts } = this;
    return Promise.resolve(this.isSaved ? { accounts, updatedAt: MOMENT } : null);
  };

  refresh = () => {
    if (this.error !== null) return Promise.reject(this.error);
    this.isSaved = true;
    return Promise.resolve();
  };
}

/** The currencies are on a page over the form. Here they take its place. */
function Tab({ isInFront = true }: Pick<Start, 'isInFront'>) {
  const [isChoosing, setChoosing] = useState(false);
  return isChoosing ? (
    <CurrencyScreen
      onDone={() => {
        setChoosing(false);
      }}
    />
  ) : (
    <TransferScreen
      isInFront={isInFront}
      onCurrency={() => {
        setChoosing(true);
      }}
    />
  );
}

export async function showTransfer(start: Start = {}) {
  const all = createTestFlow();
  const accounts = new FakeAccounts(start);
  const flow = all.start();
  flow.open('layla');
  const view = await render(
    <I18nextProvider i18n={createI18n(start.language ?? 'en')}>
      <QueryClientProvider client={createTestQueryClient()}>
        <TransfersProvider transfers={{ flow, accounts, read: all.bank.byId }}>
          <Tab {...(start.isInFront === undefined ? {} : { isInFront: start.isInFront })} />
        </TransfersProvider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return { ...all, accounts, flow, view };
}

export const press = (id: string) => fireEvent.press(screen.getByTestId(id));
export const typeInto = (id: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(id), text);

export async function fillForm(amount = '25.00') {
  await screen.findByTestId('transfer-from-acc_main');
  await typeInto('transfer-name', 'Sam Weber');
  await typeInto('transfer-iban', 'de84 3704 0044 0000 0000 03');
  await typeInto('transfer-amount', amount);
}

/** From the empty form to the review, as a person does it. */
export async function showReview(start: Start = {}) {
  const all = await showTransfer(start);
  await fillForm();
  await press('transfer-continue');
  await screen.findByTestId('transfer-confirm');
  return all;
}

/** Lets everything finish that was started. */
export const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));
