import { type Language, LANGUAGES } from '@/core/language';

/** What the person picked. `system` means: follow the phone. */
export const LANGUAGE_CHOICES = ['system', ...LANGUAGES] as const;
export type LanguageChoice = (typeof LANGUAGE_CHOICES)[number];

export const APPEARANCES = ['system', 'light', 'dark'] as const;
export type Appearance = (typeof APPEARANCES)[number];

export interface Preferences {
  readonly language: LanguageChoice;
  readonly appearance: Appearance;
}

export type Direction = 'ltr' | 'rtl';

const oneOf = <T extends string>(all: readonly T[], value: string | null): T | null =>
  all.find((item) => item === value) ?? null;

export const parseLanguageChoice = (value: string | null): LanguageChoice | null =>
  oneOf(LANGUAGE_CHOICES, value);

export const parseAppearance = (value: string | null): Appearance | null =>
  oneOf(APPEARANCES, value);

/**
 * The language to show. For `system` it is the first language of the phone that the app has,
 * and English when it has none of them.
 */
export function resolveLanguage(choice: LanguageChoice, phoneTags: readonly string[]): Language {
  if (choice !== 'system') return choice;
  for (const tag of phoneTags) {
    const primary = tag.split(/[-_]/)[0]?.toLowerCase() ?? '';
    const found = oneOf(LANGUAGES, primary);
    if (found !== null) return found;
  }
  return 'en';
}

export const directionOf = (language: Language): Direction => (language === 'ar' ? 'rtl' : 'ltr');

/** The scheme to force, or nothing when the phone decides. */
export const forcedScheme = (appearance: Appearance): 'light' | 'dark' | undefined =>
  appearance === 'system' ? undefined : appearance;
