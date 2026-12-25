import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText, ChoiceRow, Group, ScreenContainer, useAnnounce } from '@/design-system';

import {
  type Appearance,
  APPEARANCES,
  LANGUAGE_CHOICES,
  type LanguageChoice,
} from '../domain/preferences';
import { type SettingsViewModel, useSettingsViewModel } from './use-settings-view-model';

// Written out, not built from parts, so that the locale check sees every key.
const LANGUAGE_LABELS = {
  system: 'settings.language.system',
  en: 'settings.language.en',
  ar: 'settings.language.ar',
} as const satisfies Record<LanguageChoice, string>;

const APPEARANCE_LABELS = {
  system: 'settings.appearance.system',
  light: 'settings.appearance.light',
  dark: 'settings.appearance.dark',
} as const satisfies Record<Appearance, string>;

export interface SettingsScreenProps {
  /** Put below the choices by the composition root. */
  footer?: ReactNode;
}

function LanguageGroup({ model }: { model: SettingsViewModel }) {
  const { t } = useTranslation();
  return (
    <Group title={t('settings.language.title')} accessibilityRole="radiogroup">
      {LANGUAGE_CHOICES.map((language) => (
        <ChoiceRow
          key={language}
          testID={`language-${language}`}
          label={t(LANGUAGE_LABELS[language])}
          selected={model.language === language}
          onSelect={() => {
            model.selectLanguage(language);
          }}
        />
      ))}
    </Group>
  );
}

function AppearanceGroup({ model }: { model: SettingsViewModel }) {
  const { t } = useTranslation();
  return (
    <Group title={t('settings.appearance.title')} accessibilityRole="radiogroup">
      {APPEARANCES.map((appearance) => (
        <ChoiceRow
          key={appearance}
          testID={`appearance-${appearance}`}
          label={t(APPEARANCE_LABELS[appearance])}
          selected={model.appearance === appearance}
          onSelect={() => {
            model.selectAppearance(appearance);
          }}
        />
      ))}
    </Group>
  );
}

export function SettingsScreen({ footer }: SettingsScreenProps) {
  const { t } = useTranslation();
  const model = useSettingsViewModel();
  const problem = model.failedSaves > 0 ? t('settings.saveFailed') : undefined;
  useAnnounce(problem, model.failedSaves);
  return (
    <ScreenContainer testID="screen-settings">
      {problem === undefined ? null : (
        <AppText tone="danger" accessibilityRole="alert">
          {problem}
        </AppText>
      )}
      <LanguageGroup model={model} />
      <AppearanceGroup model={model} />
      {footer}
    </ScreenContainer>
  );
}
