import type { i18n } from 'i18next';

import { type Direction, directionOf, type Language } from '@/core/language';

interface LanguageFollowers {
  /** The language to show now. */
  language: () => Language;
  /** Calls back when the person changes a setting, and when the app comes back to the front. */
  onMayHaveChanged: (listener: () => void) => void;
  texts: i18n;
  applyDirection: (direction: Direction) => void;
}

/**
 * Keeps the words, and the direction the platform starts with, on the language of the app. The
 * phone's own language can change while the app is in the background, so that is looked at too.
 */
export function followLanguage(followers: LanguageFollowers): void {
  const { language, onMayHaveChanged, texts, applyDirection } = followers;
  applyDirection(directionOf(language()));
  onMayHaveChanged(() => {
    const next = language();
    if (texts.language === next) return;
    applyDirection(directionOf(next));
    void texts.changeLanguage(next);
  });
}
