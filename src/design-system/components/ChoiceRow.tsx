import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { borderWidth, minTouchTarget, radio, spacing } from '../tokens';
import { AppText } from './AppText';

export interface ChoiceRowProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
  testID?: string;
}

/** The mark of a radio button, drawn, so that it needs no icon font and mirrors safely. */
function RadioMark({ selected }: { selected: boolean }) {
  const { colors } = useTheme();
  const ring = selected ? colors.accent : colors.textSecondary;
  return (
    <View style={[styles.ring, { borderColor: ring }]}>
      {selected ? (
        <View testID="radio-dot" style={[styles.dot, { backgroundColor: colors.accent }]} />
      ) : null}
    </View>
  );
}

/** One option of a set where exactly one is chosen. The row highlights while pressed. */
export function ChoiceRow({ label, selected, onSelect, testID }: ChoiceRowProps) {
  const { colors } = useTheme();
  const android = Platform.OS === 'android';
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      testID={testID}
      onPress={onSelect}
      android_ripple={{ color: colors.border }}
      style={({ pressed }) => [
        styles.row,
        pressed && !android ? { backgroundColor: colors.border } : null,
      ]}
    >
      <AppText style={styles.label}>{label}</AppText>
      <RadioMark selected={selected} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  label: { flex: 1 },
  ring: {
    width: radio.size,
    height: radio.size,
    borderRadius: radio.size / 2,
    borderWidth: borderWidth.thick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: radio.dot, height: radio.dot, borderRadius: radio.dot / 2 },
});
