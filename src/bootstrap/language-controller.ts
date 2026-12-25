import type { i18n } from 'i18next';

import type { Settings } from '@/features/settings';

export interface LanguageState {
  /** The app is about to load again, so the screen should stay as it is. */
  readonly restarting: boolean;
  /** Only closing the app and opening it again will turn the layout. */
  readonly restartNeeded: boolean;
}

export interface LanguageController {
  getState(): LanguageState;
  subscribe(listener: () => void): () => void;
}

/**
 * Keeps the direction of the platform and the words of the app on the chosen language. It runs
 * once when it is created, before the first frame, and then after every saved change.
 */
export function createLanguageController(settings: Settings, texts: i18n): LanguageController {
  let state: LanguageState = { restarting: false, restartNeeded: false };
  let applied = settings.language();
  const listeners = new Set<() => void>();

  const publish = (next: LanguageState) => {
    state = next;
    listeners.forEach((listener) => {
      listener();
    });
  };

  const showWords = (restartNeeded: boolean) => {
    if (texts.language !== applied) void texts.changeLanguage(applied);
    publish({ restarting: false, restartNeeded });
  };

  const apply = () => {
    const outcome = settings.syncDirection(() => {
      showWords(true);
    });
    // Words in the new language on a layout that is about to turn would be a half-turned screen.
    if (outcome === 'restarting') publish({ restarting: true, restartNeeded: false });
    else showWords(outcome === 'restart-by-hand');
  };

  apply();
  settings.subscribe(() => {
    if (settings.language() === applied) return;
    applied = settings.language();
    apply();
  });

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
