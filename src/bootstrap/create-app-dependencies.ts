/** The composition root: the one place that creates objects and connects features. See ADR 002. */
import { type ApiClientOptions, createApiClient, type Send } from '@moneta/networking';
import type { QueryClient } from '@tanstack/react-query';
import type { i18n } from 'i18next';

import { createQueryClient } from '@/api/create-query-client';
import type { Direction } from '@/core/language';
import { type DatabaseFile, PersonDatabase } from '@/database';
import { type Accounts, accountsKeys, createAccounts } from '@/features/accounts';
import { type AssistantChat, createAssistant } from '@/features/assistant';
import {
  type Auth,
  type AuthPorts,
  createAuth,
  createTokenStorage,
  forgetOldInstallation,
  renewSession,
} from '@/features/auth';
import { createErrorReports, type ErrorReports } from '@/features/diagnostics';
import { createSettings, type Settings, type SettingsPorts } from '@/features/settings';
import {
  type AccountSource,
  createTransactions,
  type Transactions,
  transactionsKeys,
} from '@/features/transactions';
import {
  createTransfers,
  type SentTransferFile,
  type TransferAccounts,
  type Transfers,
  type TransferSigner,
  transfersKeys,
} from '@/features/transfers';
import { createI18n } from '@/i18n/create-i18n';

import { followLanguage } from './follow-language';
import { createSavedData } from './saved-data';

/** What a log out would lose. Other features know. */
type Unfinished = Pick<AuthPorts, 'hasOpenTransfer' | 'hasUnsentNotes'>;

/** What the platform has to give. Tests give fakes. */
export interface AppPorts
  extends
    SettingsPorts,
    Omit<AuthPorts, 'client' | 'onSignedOut' | 'onForeground' | 'cancelWord' | keyof Unfinished> {
  /** The bank. A test also gives the server that answers. */
  bank: Pick<ApiClientOptions, 'baseUrl' | 'newId' | 'log' | 'fetch'>;
  /** Which app this is, for a report about an error. */
  about: { readonly app: string; readonly system: string };
  /** Calls back for each error that no screen caught. */
  onUncaughtError: (record: ErrorReports['record']) => void;
  /** Where the saved data of the person is kept. */
  personFile: DatabaseFile;
  /** Where a transfer without an answer is kept. Apart from `personFile`: see ADR 013. */
  sentTransferFile: SentTransferFile;
  /** The key that approves transfers. */
  signer: TransferSigner;
  isOnline: () => boolean;
  /** Calls back each time the phone is online again. */
  onReconnect: (listener: () => void) => void;
  applyDirection: (direction: Direction) => void;
  /** Calls back each time the app comes back to the front. */
  onForeground: (listener: () => void) => void;
}

export interface AppDependencies {
  auth: Auth;
  accounts: Accounts;
  transactions: Transactions;
  transfers: Transfers;
  assistant: AssistantChat;
  errors: ErrorReports;
  queries: QueryClient;
  settings: Settings;
  i18n: i18n;
}

/** In the store that goes away with the app, unlike the Keychain of iOS. */
const INSTALLED = 'installed';

function startAuth(
  ports: AppPorts & Unfinished,
  queries: QueryClient,
  people: PersonDatabase,
  texts: i18n,
) {
  const isKnown = forgetOldInstallation(ports.secrets, {
    exists: () => ports.storage.get(INSTALLED) !== null,
    write: () => {
      ports.storage.set(INSTALLED, 'yes');
      // The Keychain keeps the signing key of a deleted app too.
      ports.signer.deleteKey().catch(() => undefined);
    },
  });
  // Not deleted: after a start that only had a hiccup the next one finds the session again.
  const tokens = createTokenStorage(ports.secrets);
  const client = createApiClient({
    ...ports.bank,
    storage: isKnown ? tokens : { ...tokens, load: () => Promise.resolve(null) },
    renew: renewSession,
    onSessionEvent: (event) => {
      // After `notSaved` the session goes on. The person may have to sign in at the next launch.
      if (event === 'expired') auth.session.expired();
    },
  });
  const saved = createSavedData(people, ports.storage);
  const auth = createAuth({
    ...ports,
    client,
    cancelWord: () => texts.t('auth.logOut.cancel'),
    onSignedOut: () => {
      saved.leave(auth.session.getState(), ports.hasUnsentNotes());
      queries.clear();
    },
  });
  auth.session.subscribe(() => {
    const state = auth.session.getState();
    if (state.status === 'signedIn') saved.meet(state.profile.id);
  });
  return { auth, send: client.send };
}

/** What other features have to know about the accounts. */
function accountSource(
  accounts: Accounts,
  queries: QueryClient,
): { feed: AccountSource; transfers: TransferAccounts } {
  const saved = async () => {
    const overview = await accounts.overview();
    return (
      overview && {
        accounts: overview.accounts.map(({ id, name, balance }) => ({
          id,
          name,
          currency: balance.currency,
        })),
        isComplete: overview.isComplete,
      }
    );
  };
  const refresh = async (signal?: AbortSignal) => {
    await accounts.refresh(signal);
    void queries.invalidateQueries({ queryKey: accountsKeys.saved });
    const known = await saved();
    if (known === null) throw new Error('The accounts were asked for and not saved');
    return known;
  };
  return { feed: { saved, refresh }, transfers: { saved: accounts.overview, refresh } };
}

/** Money moved: what is on the screen asks again now, and the rest when it is opened. */
function balancesChanged(queries: QueryClient): void {
  for (const { refresh } of [accountsKeys, transactionsKeys, transfersKeys]) {
    void queries.invalidateQueries({ queryKey: refresh });
  }
}

/** Whoever is signed in has one transfer at a time, and nobody else sees it or what they asked. */
function followSession(
  { session }: Auth,
  {
    transfers: { flow },
    transactions: { notes },
    assistant,
  }: Pick<AppDependencies, 'transfers' | 'transactions' | 'assistant'>,
): void {
  session.subscribe(() => {
    const state = session.getState();
    if (state.status === 'signedIn') {
      flow.open(state.profile.id);
      notes.sync.open();
    }
    if (state.status !== 'signedOut') return;
    flow.close({ isLogOut: state.reason === 'loggedOut' });
    notes.sync.close();
    assistant.forget();
  });
}

/** The features that show what the bank knows about the person, and move their money. */
function startBanking(
  send: Send,
  ports: AppPorts & { canAsk: () => boolean },
  queries: QueryClient,
  people: PersonDatabase,
) {
  const now = () => new Date();
  const sources = { send, database: people.current, now };
  const accounts = createAccounts(sources);
  const known = accountSource(accounts, queries);
  const transactions = createTransactions({
    ...sources,
    accounts: known.feed,
    newId: ports.bank.newId,
    onNotesChanged: () => void queries.invalidateQueries({ queryKey: transactionsKeys.saved }),
  });
  ports.onForeground(transactions.notes.sync.start);
  ports.onReconnect(transactions.notes.sync.start);
  const transfers = createTransfers({
    send,
    now,
    accounts: known.transfers,
    sentFile: ports.sentTransferFile,
    signer: ports.signer,
    isOnline: ports.isOnline,
    canAsk: ports.canAsk,
    newKey: ports.bank.newId,
    onBalancesChanged: () => {
      balancesChanged(queries);
    },
  });
  const assistant = createAssistant({
    send,
    timeZone: () => new Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  return { accounts, transactions, transfers, assistant };
}

/** First of all, so that an error while the rest starts is written down too. */
function startReports({ storage, about, bank, onUncaughtError }: AppPorts) {
  let requestId: string | null = null;
  const errors = createErrorReports({
    storage,
    about,
    now: () => new Date(),
    lastRequestId: () => requestId,
  });
  onUncaughtError(errors.record);
  const log: NonNullable<ApiClientOptions['log']> = (line) => {
    // The id and nothing else: the path of a line has the id of an account in it.
    requestId = line.id;
    bank.log?.(line);
  };
  return { errors, bank: { ...bank, log } };
}

export function createAppDependencies(given: AppPorts): AppDependencies {
  const { errors, bank } = startReports(given);
  const ports = { ...given, bank };
  const queries = createQueryClient();
  const people = new PersonDatabase(ports.personFile);
  const settings = createSettings(ports);
  const texts = createI18n(settings.language());
  const { auth, send } = startAuth(
    {
      ...ports,
      hasOpenTransfer: () => banking.transfers.flow.hasOpenTransfer(),
      // Not read yet counts as yes: nothing is thrown away on a guess.
      hasUnsentNotes: () => banking.transactions.notes.hasUnsent() !== false,
    },
    queries,
    people,
    texts,
  );
  const banking = startBanking(send, { ...ports, canAsk: auth.lock.isAppOpen }, queries, people);
  followSession(auth, banking);
  followLanguage({
    language: () => settings.language(),
    onMayHaveChanged: (listener) => {
      settings.subscribe(listener);
      ports.onForeground(listener);
    },
    texts,
    applyDirection: ports.applyDirection,
  });
  return { auth, ...banking, errors, queries, settings, i18n: texts };
}
