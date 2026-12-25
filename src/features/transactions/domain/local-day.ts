/**
 * A day on the calendar of the person, such as "2026-03-09". It is text, so it stays the same day
 * when the phone moves to another time zone, and two of them compare in order.
 */
export type LocalDay = string;

const twoDigits = (value: number): string => String(value).padStart(2, '0');

export const localDay = (date: Date): LocalDay =>
  [
    String(date.getFullYear()).padStart(4, '0'),
    twoDigits(date.getMonth() + 1),
    twoDigits(date.getDate()),
  ].join('-');

/** The first moment of the day here, or of one that is `later` days after it. */
export function startOfDay(day: LocalDay, later = 0): Date {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  // By the calendar and not by 24 hours: a day with a clock change is shorter or longer.
  return new Date(year, month - 1, date + later);
}
