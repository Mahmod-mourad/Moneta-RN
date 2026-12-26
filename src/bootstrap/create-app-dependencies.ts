/** The composition root: the one place that creates objects and connects features. See ADR 002. */
import { type ApiClientOptions, createApiClient, type Send } from '@moneta/networking';
import type { QueryClient } from '@tanstack/react-query';
import type { i18n } from 'i18next';

import { createQueryClient } from '@/api/create-query-client';
import type { Direction } from '@/core/language';
import { type DatabaseFile, PersonDatabase } from '@/database';
import { type Accounts, accountsKeys, createAccounts } from '@/features/accounts';
import {
  type Auth,
  type AuthPorts,
  createAuth,
  createTokenStorage,
  forgetOldInstallation,
  renewSession,
} from '@/features/auth';
import { createSettings, type Settings, type SettingsPorts } from '@/features/settings';
import { type AccountSource, createTransactions, type Transactions } from '@/features/transactions';
import { createI18n } from '@/i18n/create-i18n';

import { followLanguage } from './follow-language';

/** What the platform has to give. Tests give fakes. */
export interface AppPorts
  extends SettingsPorts, Omit<AuthPorts, 'client' | 'onSignedOut' | 'onForeground' | 'cancelWord'> {
  /** The bank. A test also gives the server that answers. */
  bank: Pick<ApiClientOptions, 'baseUrl' | 'newId' | 'log' | 'fetch'>;
  /** Where the saved data of the person is kept. */
  personFile: DatabaseFile;
  applyDirection: (direction: Direction) => void;
  /** Calls back each time the app comes back to the front. */
  onForeground: (listener: () => void) => void;
}

export interface AppDependencies {
  auth: Auth;
  accounts: Accounts;
  transactions: Transactions;
  queries: QueryClient;
  settings: Settings;
  i18n: i18n;
}

/** In the store that goes away with the app, unlike the Keychain of iOS. */
const INSTALLED = 'installed';

function startAuth(ports: AppPorts, queries: QueryClient, people: PersonDatabase, texts: i18n) {
  const isKnown = forgetOldInstallation(ports.secrets, {
    exists: () => ports.storage.get(INSTALLED) !== null,
    write: () => {
      ports.storage.set(INSTALLED, 'yes');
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
  const auth = createAuth({
    ...ports,
    client,
    cancelWord: () => texts.t('auth.logOut.cancel'),
    onSignedOut: () => {
      people.signedOut();
      queries.clear();
    },
  });
  auth.session.subscribe(() => {
    const state = auth.session.getState();
    if (state.status === 'signedIn') people.signedIn(state.profile.id);
  });
  return { auth, send: client.send };
}

/** What Transactions has to know about the accounts, which belong to another feature. */
function accountSource(accounts: Accounts, queries: QueryClient): AccountSource {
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
  return {
    saved,
    refresh: async (signal) => {
      await accounts.refresh(signal);
      void queries.invalidateQueries({ queryKey: accountsKeys.saved });
      const known = await saved();
      if (known === null) throw new Error('The accounts were asked for and not saved');
      return known;
    },
  };
}

/** The features that show what the bank knows about the person. */
function startBanking(send: Send, queries: QueryClient, people: PersonDatabase) {
  const sources = { send, database: people.current, now: () => new Date() };
  const accounts = createAccounts(sources);
  const transactions = createTransactions({
    ...sources,
    accounts: accountSource(accounts, queries),
  });
  return { accounts, transactions };
}

export function createAppDependencies(ports: AppPorts): AppDependencies {
  const queries = createQueryClient();
  const people = new PersonDatabase(ports.personFile);
  const settings = createSettings(ports);
  const texts = createI18n(settings.language());
  const { auth, send } = startAuth(ports, queries, people, texts);
  followLanguage({
    language: () => settings.language(),
    onMayHaveChanged: (listener) => {
      settings.subscribe(listener);
      ports.onForeground(listener);
    },
    texts,
    applyDirection: ports.applyDirection,
  });
  return { auth, ...startBanking(send, queries, people), queries, settings, i18n: texts };
}
