import { formatDay, formatFullDay, formatShortDay, formatTime } from './format-date';

const NOW = new Date(2026, 11, 26, 1, 30);
const near = { today: 'Today', yesterday: 'Yesterday' };
const day = (date: Date) => formatDay(date, NOW, 'en', near);

it('names a day by the calendar, not by the hours since', () => {
  expect(day(new Date(2026, 11, 26, 0, 0))).toBe('Today');
  // Two hours ago, and yes, yesterday.
  expect(day(new Date(2026, 11, 25, 23, 30))).toBe('Yesterday');
  expect(day(new Date(2026, 11, 24, 23, 59))).toBe('Thursday, December 24');
  expect(day(new Date(2025, 11, 26))).toBe('Friday, December 26, 2025');
});

it('does not call a day in the future "Today"', () => {
  expect(day(new Date(2026, 11, 27))).toBe('Sunday, December 27');
});

it('keeps a short day on one line, beside other words', () => {
  const date = new Date(2026, 11, 18);
  expect(formatShortDay(date, 'en')).toBe('Dec\u00a018,\u00a02026');
  expect(formatShortDay(date, 'ar')).toBe('18\u00a0ديسمبر\u00a02026');
});

it('writes Arabic with Latin digits', () => {
  const date = new Date(2026, 11, 18, 14, 5);
  expect(formatDay(date, NOW, 'ar', near)).toBe('الجمعة، 18 ديسمبر');
  expect(formatFullDay(date, 'ar')).toBe('18 ديسمبر 2026');
  expect(formatTime(date, 'ar')).toMatch(/^2:05/);
  expect(formatTime(date, 'en')).toMatch(/^2:05\sPM$/);
});
