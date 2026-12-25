import { AppText, ChoiceRow, Group, ScreenContainer, useAnnounce } from '@/design-system';

import {
  type Appearance,
  APPEARANCES,
  LANGUAGE_CHOICES,
  type LanguageChoice,
} from '../domain/preferences';
import { useSettingsViewModel } from './use-settings-view-model';

/** Every word on the screen. The caller reads them from the locale files. */
export interface SettingsTexts {
  languageTitle: string;
  languages: Record<LanguageChoice, string>;
  appearanceTitle: string;
  appearances: Record<Appearance, string>;
  saveFailed: string;
}

export function SettingsScreen({ texts }: { texts: SettingsTexts }) {
  const model = useSettingsViewModel();
  useAnnounce(model.saveFailed ? texts.saveFailed : undefined);
  return (
    <ScreenContainer>
      {model.saveFailed ? (
        <AppText tone="danger" accessibilityRole="alert">
          {texts.saveFailed}
        </AppText>
      ) : null}
      <Group title={texts.languageTitle} accessibilityRole="radiogroup">
        {LANGUAGE_CHOICES.map((language) => (
          <ChoiceRow
            key={language}
            label={texts.languages[language]}
            selected={model.language === language}
            onSelect={() => {
              model.selectLanguage(language);
            }}
          />
        ))}
      </Group>
      <Group title={texts.appearanceTitle} accessibilityRole="radiogroup">
        {APPEARANCES.map((appearance) => (
          <ChoiceRow
            key={appearance}
            label={texts.appearances[appearance]}
            selected={model.appearance === appearance}
            onSelect={() => {
              model.selectAppearance(appearance);
            }}
          />
        ))}
      </Group>
    </ScreenContainer>
  );
}
