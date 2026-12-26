/** The composition root: the one place that creates objects and connects features. See ADR 002. */
import { createApiClient, type ApiClientOptions } from '@moneta/networking';
import type { QueryClient } from '@tanstack/react-query';
import type { i18n } from 'i18next';

import type { Direction } from '@/core/language';
import {
  type Auth,
  type AuthPorts,
  createAuth,
  createTokenStorage,
  forgetOldInstallation,
  renewSession,
} from '@/features/auth';
import { createSettings, type Settings, type SettingsPorts } from '@/features/settings';
import { createI18n } from '@/i18n/create-i18n';

import { createQueryClient } from './create-query-client';
import { followLanguage } from './follow-language';

/** What the platform has to give. Tests give fakes. */
export interface AppPorts
  extends SettingsPorts, Omit<AuthPorts, 'client' | 'onSignedOut' | 'onForeground' | 'cancelWord'> {
  /** The bank. A test also gives the server that answers. */
  bank: Pick<ApiClientOptions, 'baseUrl' | 'newId' | 'log' | 'fetch'>;
  applyDirection: (direction: Direction) => void;
  /** Calls back each time the app comes back to the front. */
  onForeground: (listener: () => void) => void;
}

export interface AppDependencies {
  auth: Auth;
  queries: QueryClient;
  settings: Settings;
  i18n: i18n;
}

/** In the store that goes away with the app, unlike the Keychain of iOS. */
const INSTALLED = 'installed';

function startAuth(ports: AppPorts, queries: QueryClient, texts: i18n): Auth {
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
      queries.clear();
    },
  });
  return auth;
}

export function createAppDependencies(ports: AppPorts): AppDependencies {
  const queries = createQueryClient();
  const settings = createSettings(ports);
  const texts = createI18n(settings.language());
  const auth = startAuth(ports, queries, texts);
  followLanguage({
    language: () => settings.language(),
    onMayHaveChanged: (listener) => {
      settings.subscribe(listener);
      ports.onForeground(listener);
    },
    texts,
    applyDirection: ports.applyDirection,
  });
  return { auth, queries, settings, i18n: texts };
}
