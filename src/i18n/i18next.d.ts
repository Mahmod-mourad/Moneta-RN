/** Makes a key that does not exist in English a type error. */
import 'i18next';

import type en from '../locales/en.json';

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}
