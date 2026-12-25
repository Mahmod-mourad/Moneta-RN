import type { ReactNode } from 'react';

import { ThemeProvider } from '@/design-system';
import { forcedScheme, SettingsProvider, usePreferences } from '@/features/settings';

import type { AppDependencies } from './create-app-dependencies';

/** Connects Settings to the design system, which does not know that Settings exists. */
function ThemeFromSettings({ children }: { children: ReactNode }) {
  const { appearance } = usePreferences();
  return <ThemeProvider scheme={forcedScheme(appearance)}>{children}</ThemeProvider>;
}

/** One typed context per feature, each filled here. */
export function AppProviders({
  dependencies,
  children,
}: {
  dependencies: AppDependencies;
  children: ReactNode;
}) {
  return (
    <SettingsProvider settings={dependencies.settings}>
      <ThemeFromSettings>{children}</ThemeFromSettings>
    </SettingsProvider>
  );
}
