import type { Language } from './language';

/** Latin digits in Arabic too, as in amounts: iOS and Android differ when it is left to them. */
const LOCALE: Record<Language, string> = { en: 'en', ar: 'ar-u-nu-latn' };

const DAY = { weekday: 'long', day: 'numeric', month: 'long' } as const;
const TIME = { hour: 'numeric', minute: '2-digit' } as const;

/** Making one takes long on a phone, and a list needs the same one for every row. */
const made = new Map<string, Intl.DateTimeFormat>();

function formatter(language: Language, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = language + JSON.stringify(options);
  const known = made.get(key) ?? new Intl.DateTimeFormat(LOCALE[language], options);
  made.set(key, known);
  return known;
}

/** How many midnights lie between the two, by the calendar here. */
function daysBetween(date: Date, now: Date): number {
  const noon = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
  return Math.round((noon(now).getTime() - noon(date).getTime()) / 86_400_000);
}

export interface NearDays {
  readonly today: string;
  readonly yesterday: string;
}

/** "Today", "Yesterday", "Friday, December 18", and with the year when it is another one. */
export function formatDay(date: Date, now: Date, language: Language, near: NearDays): string {
  const days = daysBetween(date, now);
  if (days === 0) return near.today;
  if (days === 1) return near.yesterday;
  const isThisYear = date.getFullYear() === now.getFullYear();
  return formatter(language, isThisYear ? DAY : { ...DAY, year: 'numeric' }).format(date);
}

export const formatTime = (date: Date, language: Language): string =>
  formatter(language, TIME).format(date);

/** "December 18, 2026", for a day that a person picks or reads by itself. */
export const formatFullDay = (date: Date, language: Language): string =>
  formatter(language, { day: 'numeric', month: 'long', year: 'numeric' }).format(date);

/** "Dec 18, 2026", for a line that has more than the day. It never breaks in the middle. */
export const formatShortDay = (date: Date, language: Language): string =>
  formatter(language, { day: 'numeric', month: 'short', year: 'numeric' })
    .format(date)
    .replaceAll(' ', '\u00a0');
