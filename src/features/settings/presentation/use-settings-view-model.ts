import { useState } from 'react';

import type { Appearance, LanguageChoice, Preferences } from '../domain/preferences';
import type { ChangeResult } from '../service/preferences-repository';
import { usePreferences, useSettings } from './settings-context';

export interface SettingsViewModel extends Preferences {
  /** How many times in a row saving failed. The last choice was kept when it is not 0. */
  failedSaves: number;
  selectLanguage: (language: LanguageChoice) => void;
  selectAppearance: (appearance: Appearance) => void;
}

export function useSettingsViewModel(): SettingsViewModel {
  const settings = useSettings();
  const preferences = usePreferences();
  const [failedSaves, setFailedSaves] = useState(0);
  const report = (result: ChangeResult) => {
    if (result === 'failed') setFailedSaves((count) => count + 1);
    if (result === 'saved') setFailedSaves(0);
  };
  return {
    ...preferences,
    failedSaves,
    selectLanguage: (language) => {
      report(settings.changeLanguage(language));
    },
    selectAppearance: (appearance) => {
      report(settings.changeAppearance(appearance));
    },
  };
}
