/** The composition root: the one place that creates objects and connects features. See ADR 002. */
import type { i18n } from 'i18next';

import type { Direction } from '@/core/language';
import { createSettings, type Settings, type SettingsPorts } from '@/features/settings';
import { createI18n } from '@/i18n/create-i18n';

import { followLanguage } from './follow-language';

/** What the platform has to give. Tests give fakes. */
export interface AppPorts extends SettingsPorts {
  applyDirection: (direction: Direction) => void;
  /** Calls back each time the app comes back to the front. */
  onForeground: (listener: () => void) => void;
}

export interface AppDependencies {
  settings: Settings;
  i18n: i18n;
}

export function createAppDependencies(ports: AppPorts): AppDependencies {
  const settings = createSettings(ports);
  const texts = createI18n(settings.language());
  followLanguage({
    language: () => settings.language(),
    onMayHaveChanged: (listener) => {
      settings.subscribe(listener);
      ports.onForeground(listener);
    },
    texts,
    applyDirection: ports.applyDirection,
  });
  return { settings, i18n: texts };
}
