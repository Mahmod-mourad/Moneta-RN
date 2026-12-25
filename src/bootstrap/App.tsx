import { LocaleProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { directionOf } from '@/core/language';
import { DirectionProvider } from '@/design-system';
import { SessionGate } from '@/features/auth';
import { useLanguage } from '@/i18n/use-language';

import { AppProviders } from './AppProviders';
import { AppTabs } from './AppTabs';
import type { AppDependencies } from './create-app-dependencies';
import { NavigationTheme } from './NavigationTheme';

/**
 * Three things have to be told the direction, and then a change of language turns the whole app at
 * once: the views, through the style of the outermost one; the headers, through the router; and
 * the tab bar. See ADR 003.
 */
function Shell() {
  const direction = directionOf(useLanguage());
  return (
    <LocaleProvider direction={direction}>
      <NavigationTheme>
        <StatusBar style="auto" />
        <DirectionProvider direction={direction}>
          <SessionGate>
            <AppTabs direction={direction} />
          </SessionGate>
        </DirectionProvider>
      </NavigationTheme>
    </LocaleProvider>
  );
}

export function App({ dependencies }: { dependencies: AppDependencies }) {
  return (
    <AppProviders dependencies={dependencies}>
      <Shell />
    </AppProviders>
  );
}
