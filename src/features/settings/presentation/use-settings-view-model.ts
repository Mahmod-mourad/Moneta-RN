import { useState } from 'react';

import type { Appearance, LanguageChoice, Preferences } from '../domain/preferences';
import type { ChangeResult } from '../service/preferences-repository';
import { usePreferences, useSettings } from './settings-context';

export interface SettingsViewModel extends Preferences {
  saveFailed: boolean;
  selectLanguage: (language: LanguageChoice) => void;
  selectAppearance: (appearance: Appearance) => void;
}

export function useSettingsViewModel(): SettingsViewModel {
  const settings = useSettings();
  const preferences = usePreferences();
  const [saveFailed, setSaveFailed] = useState(false);
  const report = (result: ChangeResult) => {
    if (result !== 'unchanged') setSaveFailed(result === 'failed');
  };
  return {
    ...preferences,
    saveFailed,
    selectLanguage: (language) => {
      report(settings.changeLanguage(language));
    },
    selectAppearance: (appearance) => {
      report(settings.changeAppearance(appearance));
    },
  };
}
