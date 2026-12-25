/** The composition root: the one place that creates objects and connects features. See ADR 002. */
import { createSettings, type KeyValueStorage, type PreferencesState } from '@/features/settings';

/** What the platform has to give. Tests give fakes. */
export interface AppPorts {
  storage: KeyValueStorage;
}

export interface AppDependencies {
  settings: PreferencesState;
}

export function createAppDependencies({ storage }: AppPorts): AppDependencies {
  return { settings: createSettings({ storage }) };
}
