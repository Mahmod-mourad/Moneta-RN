import './plural-rules';

import { createInstance, type i18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { Language } from '@/core/language';

import ar from '../locales/ar.json';
import en from '../locales/en.json';

/**
 * All words are in the bundle, so the instance is ready when this returns and the first frame
 * already has its text.
 */
export function createI18n(language: Language): i18n {
  const instance = createInstance();
  void instance.use(initReactI18next).init({
    lng: language,
    fallbackLng: 'en',
    resources: { en: { translation: en }, ar: { translation: ar } },
    initAsync: false,
    // React escapes text by itself.
    interpolation: { escapeValue: false },
  });
  return instance;
}
