/** The composition root: the one place that creates objects and connects features. See ADR 002. */
import type { i18n } from 'i18next';

import { createSettings, type Settings, type SettingsPorts } from '@/features/settings';
import { createI18n } from '@/i18n/create-i18n';

import { createLanguageController, type LanguageController } from './language-controller';

/** What the platform has to give. Tests give fakes. */
export type AppPorts = SettingsPorts;

export interface AppDependencies {
  settings: Settings;
  i18n: i18n;
  language: LanguageController;
  /** The direction the app is laid out in, for native parts that do not follow it by themselves. */
  layoutDirection: 'ltr' | 'rtl';
}

export function createAppDependencies(ports: AppPorts): AppDependencies {
  const settings = createSettings(ports);
  const texts = createI18n(settings.language());
  return {
    settings,
    i18n: texts,
    language: createLanguageController(settings, texts),
    layoutDirection: ports.direction.isRtl() ? 'rtl' : 'ltr',
  };
}
