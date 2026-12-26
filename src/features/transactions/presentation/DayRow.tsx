import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';

import { formatFullDay } from '@/core/format-date';
import { AppText, Button, IconButton, minTouchTarget, spacing, useTheme } from '@/design-system';
import { useLanguage } from '@/i18n/use-language';

import { type LocalDay, localDay, startOfDay } from '../domain/local-day';

export interface DayRowProps {
  label: string;
  day: LocalDay | null;
  /** The other end of the range, which this day cannot pass. */
  earliest?: LocalDay | null;
  latest?: LocalDay | null;
  onChange: (day: LocalDay | null) => void;
  testID: string;
}

function usePicker({ day, earliest, latest, onChange }: DayRowProps) {
  const limits = {
    ...(earliest ? { minimumDate: startOfDay(earliest) } : {}),
    ...(latest ? { maximumDate: startOfDay(latest) } : {}),
  };
  const suggested = day ?? latest ?? earliest ?? localDay(new Date());
  const picker = {
    ...limits,
    value: startOfDay(suggested),
    mode: 'date',
    onValueChange: (_event: unknown, date: Date) => {
      onChange(localDay(date));
    },
  } as const;
  const start = () => {
    if (Platform.OS === 'android') DateTimePickerAndroid.open(picker);
    // On iOS the day itself is the button that opens the calendar.
    else onChange(suggested);
  };
  return { picker, start };
}

/** The day itself, which opens the calendar: a popover on iOS and a dialog on Android. */
function DayButton(props: DayRowProps) {
  const { label, day } = props;
  const { t } = useTranslation();
  const language = useLanguage();
  const { colors, scheme } = useTheme();
  const { picker, start } = usePicker(props);
  if (Platform.OS === 'ios' && day !== null) {
    return (
      <DateTimePicker
        {...picker}
        display="compact"
        locale={language}
        themeVariant={scheme}
        accentColor={String(colors.accent)}
        accessibilityLabel={label}
      />
    );
  }
  const title =
    day === null ? t('transactions.filter.anyDay') : formatFullDay(startOfDay(day), language);
  const spokenAs = t('transactions.filter.dayChosen', { end: label, day: title });
  return <Button kind="secondary" title={title} spokenAs={spokenAs} onPress={start} />;
}

/** One end of a range of days. */
export function DayRow(props: DayRowProps) {
  const { label, day, onChange, testID } = props;
  const { t } = useTranslation();
  return (
    <View testID={testID} style={styles.row}>
      <AppText style={styles.label}>{label}</AppText>
      <DayButton {...props} />
      {day === null ? null : (
        <IconButton
          name={{ ios: 'xmark.circle.fill', android: 'cancel' }}
          label={t('transactions.filter.removeDay', { end: label })}
          onPress={() => {
            onChange(null);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    paddingStart: spacing.md,
    paddingEnd: spacing.xs,
  },
  label: { flexGrow: 1 },
});
