import { LocaleProvider } from 'expo-router';
import { useEffect } from 'react';

import { directionOf } from '@/core/language';
import { DirectionProvider } from '@/design-system';
import { SessionGate } from '@/features/auth';
import { CatchErrors } from '@/features/diagnostics';
import { useLanguage } from '@/i18n/use-language';
import { setSwitchDirection } from '@modules/moneta-device';

import { AppProviders } from './AppProviders';
import { AppTabs } from './AppTabs';
import type { AppDependencies } from './create-app-dependencies';
import { KeepPlace, useHomeAfterSignOut } from './KeepPlace';
import { NavigationTheme } from './NavigationTheme';
import { SystemBars } from './SystemBars';

/**
 * Four things have to be told the direction, and then a change of language turns the whole app at
 * once: the views, through the style of the outermost one; the headers, through the router; the
 * tab bar; and the switches of iOS. See ADR 003.
 */
function Shell({ session }: Pick<AppDependencies['auth'], 'session'>) {
  const direction = directionOf(useLanguage());
  useHomeAfterSignOut(session);
  useEffect(() => {
    void setSwitchDirection(direction === 'rtl');
  }, [direction]);
  return (
    <LocaleProvider direction={direction}>
      <NavigationTheme>
        <SystemBars />
        <DirectionProvider direction={direction}>
          <CatchErrors>
            <SessionGate>
              <AppTabs direction={direction} />
              <KeepPlace session={session} />
            </SessionGate>
          </CatchErrors>
        </DirectionProvider>
      </NavigationTheme>
    </LocaleProvider>
  );
}

export function App({ dependencies }: { dependencies: AppDependencies }) {
  return (
    <AppProviders dependencies={dependencies}>
      <Shell session={dependencies.auth.session} />
    </AppProviders>
  );
}
