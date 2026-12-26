import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Platform } from 'react-native';

import { createI18n } from '@/i18n/create-i18n';

import { startOfDay } from '../domain/local-day';
import { DayRow, type DayRowProps } from './DayRow';

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: jest.fn(() => null),
  DateTimePickerAndroid: { open: jest.fn() },
}));

async function start(os: 'ios' | 'android', props: Partial<DayRowProps> = {}) {
  jest.replaceProperty(Platform, 'OS', os);
  const onChange = jest.fn();
  await render(
    <I18nextProvider i18n={createI18n('en')}>
      <DayRow testID="from" label="From" day={null} onChange={onChange} {...props} />
    </I18nextProvider>,
  );
  return onChange;
}
type Picker = ComponentProps<typeof DateTimePicker>;
const calendar = () => jest.mocked(DateTimePicker).mock.lastCall?.[0] as Picker;

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

it('opens the dialog of Android inside the other end of the range, and takes its day', async () => {
  const onChange = await start('android', { latest: '2026-03-09' });
  await fireEvent.press(screen.getByRole('button', { name: 'From: Any day' }));
  const options = jest.mocked(DateTimePickerAndroid.open).mock.lastCall?.[0];
  expect(options).toMatchObject({
    value: startOfDay('2026-03-09'),
    maximumDate: startOfDay('2026-03-09'),
  });
  expect(options).not.toHaveProperty('minimumDate');
  options?.onValueChange?.({} as never, new Date(2026, 1, 28, 23, 59));
  expect(onChange).toHaveBeenCalledWith('2026-02-28');
});

it('starts with a day on iOS, and then the calendar of iOS changes it', async () => {
  const onChange = await start('ios', { earliest: '2026-03-09' });
  await fireEvent.press(screen.getByRole('button', { name: 'From: Any day' }));
  expect(onChange).toHaveBeenCalledWith('2026-03-09');
  expect(DateTimePicker).not.toHaveBeenCalled();

  const onNext = await start('ios', { day: '2026-03-10', earliest: '2026-03-09' });
  expect(calendar()).toMatchObject({
    value: startOfDay('2026-03-10'),
    minimumDate: startOfDay('2026-03-09'),
    locale: 'en',
    accessibilityLabel: 'From',
  });
  calendar().onValueChange?.({} as never, new Date(2026, 2, 12, 0, 1));
  expect(onNext).toHaveBeenCalledWith('2026-03-12');
});

it('can be left out again', async () => {
  const onChange = await start('android', { day: '2026-03-10' });
  // Two of these stand under each other, so the name says which end of the range it is.
  expect(screen.getByRole('button', { name: /^From: .*March 10, 2026$/ })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /remove/i }));
  expect(onChange).toHaveBeenCalledWith(null);
});
