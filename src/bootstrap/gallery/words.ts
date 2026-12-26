import type { Language } from '@/core/language';
import { useLanguage } from '@/i18n/use-language';

/**
 * The gallery's own words. They are not in the locale files, because those ship with the app and
 * the gallery does not. Only the plural samples come from there, to show the real plural forms.
 */
const en = {
  title: 'Design system',
  text: 'Text',
  largeTitle: 'Large title',
  headline: 'Headline',
  body: 'Body text',
  caption: 'Caption',
  buttons: 'Buttons',
  primary: 'Primary',
  secondary: 'Secondary',
  destructive: 'Destructive',
  disabled: 'Disabled',
  loading: 'Loading',
  fields: 'Text fields',
  field: 'A field',
  fieldWithError: 'A field with an error',
  fieldError: 'This value is not valid.',
  card: 'A card is for one object.',
  choices: 'Choices',
  first: 'First',
  second: 'Second',
  choiceNote: 'One of the two is chosen.',
  switches: 'Switches',
  setting: 'A setting',
  amounts: 'Amounts',
  plurals: 'Plural forms',
  states: 'Screen states',
  emptyTitle: 'Nothing here',
  emptyMessage: 'There is nothing to show.',
  action: 'Add',
  errorTitle: 'Something went wrong',
  errorMessage: 'The list could not be loaded.',
  retry: 'Try again',
};

type Words = Record<keyof typeof en, string>;

const ar: Words = {
  title: 'نظام التصميم',
  text: 'النصوص',
  largeTitle: 'عنوان كبير',
  headline: 'عنوان فرعي',
  body: 'نص عادي',
  caption: 'تعليق',
  buttons: 'الأزرار',
  primary: 'أساسي',
  secondary: 'ثانوي',
  destructive: 'حذف',
  disabled: 'معطّل',
  loading: 'جارٍ التحميل',
  fields: 'حقول الإدخال',
  field: 'حقل',
  fieldWithError: 'حقل به خطأ',
  fieldError: 'هذه القيمة غير صحيحة.',
  card: 'البطاقة لعنصر واحد قائم بذاته.',
  choices: 'الاختيارات',
  first: 'الأول',
  second: 'الثاني',
  choiceNote: 'يُختار واحد من الاثنين.',
  switches: 'مفاتيح التشغيل',
  setting: 'إعداد',
  amounts: 'المبالغ',
  plurals: 'صيغ الجمع',
  states: 'حالات الشاشة',
  emptyTitle: 'لا يوجد شيء',
  emptyMessage: 'ليس هناك ما يُعرض.',
  action: 'إضافة',
  errorTitle: 'حدث خطأ',
  errorMessage: 'تعذّر تحميل القائمة.',
  retry: 'حاول مرة أخرى',
};

export const GALLERY_WORDS: Record<Language, Words> = { en, ar };

export function useWords(): Words {
  return GALLERY_WORDS[useLanguage()];
}
