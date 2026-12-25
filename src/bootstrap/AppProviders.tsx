import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';

import { SettingsProvider } from '@/features/settings';

import type { AppDependencies } from './create-app-dependencies';
import { LanguageProvider } from './language-context';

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
      <SettingsProvider settings={dependencies.settings}>
        <LanguageProvider language={dependencies.language}>{children}</LanguageProvider>
      </SettingsProvider>
    </I18nextProvider>
  );
}
