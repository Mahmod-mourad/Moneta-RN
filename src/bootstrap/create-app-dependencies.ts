/** The composition root: the one place that creates objects and connects features. See ADR 002. */
import {
  type ApplyAppearance,
  createSettings,
  type KeyValueStorage,
  type PreferencesState,
} from '@/features/settings';

/** What the platform has to give. Tests give fakes. */
export interface AppPorts {
  storage: KeyValueStorage;
  applyAppearance: ApplyAppearance;
}

export interface AppDependencies {
  settings: PreferencesState;
}

export function createAppDependencies(ports: AppPorts): AppDependencies {
  return { settings: createSettings(ports) };
}
