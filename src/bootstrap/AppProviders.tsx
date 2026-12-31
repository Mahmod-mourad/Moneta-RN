import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';

import { AccountsProvider } from '@/features/accounts';
import { AssistantProvider } from '@/features/assistant';
import { AuthProvider } from '@/features/auth';
import { DiagnosticsProvider } from '@/features/diagnostics';
import { SettingsProvider } from '@/features/settings';
import { TransactionsProvider } from '@/features/transactions';
import { TransfersProvider } from '@/features/transfers';

import type { AppDependencies } from './create-app-dependencies';

/** One typed context per feature, each filled here, and the texts around them. */
export function AppProviders({
  dependencies,
  children,
}: {
  dependencies: AppDependencies;
  children: ReactNode;
}) {
  return (
    <I18nextProvider i18n={dependencies.i18n}>
      <QueryClientProvider client={dependencies.queries}>
        <SettingsProvider settings={dependencies.settings}>
          <AuthProvider auth={dependencies.auth}>
            <AccountsProvider accounts={dependencies.accounts}>
              <TransactionsProvider transactions={dependencies.transactions}>
                <TransfersProvider transfers={dependencies.transfers}>
                  <AssistantProvider chat={dependencies.assistant}>
                    <DiagnosticsProvider errors={dependencies.errors}>
                      {children}
                    </DiagnosticsProvider>
                  </AssistantProvider>
                </TransfersProvider>
              </TransactionsProvider>
            </AccountsProvider>
          </AuthProvider>
        </SettingsProvider>
      </QueryClientProvider>
    </I18nextProvider>
  );
}
