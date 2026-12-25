import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { AppProviders } from './AppProviders';
import { AppTabs } from './AppTabs';
import type { AppDependencies } from './create-app-dependencies';
import { NavigationTheme } from './NavigationTheme';

/** A restart that has not happened by then is not going to. */
export const RESTART_TIMEOUT_MS = 3000;

/** True while a restart asked for at launch is expected to replace the app. */
function useHeldForRestart(restarting: boolean): boolean {
  const [held, setHeld] = useState(restarting);
  useEffect(() => {
    if (!held) return undefined;
    const timer = setTimeout(() => {
      setHeld(false);
    }, RESTART_TIMEOUT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [held]);
  return held;
}

/** Draws nothing while the app is about to turn around, so no frame has the wrong direction. */
export function App({ dependencies }: { dependencies: AppDependencies }) {
  const held = useHeldForRestart(dependencies.language.getState().restarting);
  if (held) return null;
  return (
    <AppProviders dependencies={dependencies}>
      <NavigationTheme>
        <StatusBar style="auto" />
        <AppTabs direction={dependencies.layoutDirection} />
      </NavigationTheme>
    </AppProviders>
  );
}
