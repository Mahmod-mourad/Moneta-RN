import { createContext, type ReactNode, useContext, useSyncExternalStore } from 'react';

import type { Preferences } from '../domain/preferences';
import type { PreferencesState } from '../service/preferences-state';

const SettingsContext = createContext<PreferencesState | null>(null);

export function SettingsProvider({
  settings,
  children,
}: {
  settings: PreferencesState;
  children: ReactNode;
}) {
  return <SettingsContext value={settings}>{children}</SettingsContext>;
}

export function useSettings(): PreferencesState {
  const settings = useContext(SettingsContext);
  if (settings === null) throw new Error('SettingsProvider is missing above this component');
  return settings;
}

/** The current choices. The component renders again when one changes. */
export function usePreferences(): Preferences {
  const settings = useSettings();
  return useSyncExternalStore(
    (listener) => settings.subscribe(listener),
    () => settings.getPreferences(),
  );
}
