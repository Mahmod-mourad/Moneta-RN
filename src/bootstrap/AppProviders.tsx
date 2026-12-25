import type { ReactNode } from 'react';

import { SettingsProvider } from '@/features/settings';

import type { AppDependencies } from './create-app-dependencies';

/** One typed context per feature, each filled here. */
export function AppProviders({
  dependencies,
  children,
}: {
  dependencies: AppDependencies;
  children: ReactNode;
}) {
  return <SettingsProvider settings={dependencies.settings}>{children}</SettingsProvider>;
}
