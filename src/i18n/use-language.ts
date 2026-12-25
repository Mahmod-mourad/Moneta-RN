import { useTranslation } from 'react-i18next';

import type { Language } from '@/core/language';

/** The language on screen, for what is formatted by hand, such as amounts. */
export function useLanguage(): Language {
  // `createI18n` accepts nothing else, and i18next types it as any text.
  return useTranslation().i18n.language as Language;
}
