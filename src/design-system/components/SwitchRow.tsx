import { Platform, StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, opacity, spacing, type ThemeColors } from '../tokens';
import { AppText } from './AppText';

export interface SwitchRowProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
}

/** The colours of a Material switch. iOS draws its own. */
const materialColors = (isOn: boolean, colors: ThemeColors) => ({
  trackColor: { true: colors.accent, false: colors.border },
  thumbColor: isOn ? colors.onAccent : colors.textSecondary,
});

/** A setting that is on or off. The switch is the platform's own. */
export function SwitchRow({ label, value, onChange, disabled = false, testID }: SwitchRowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {/* The switch says the label itself, so a screen reader does not stop here twice. */}
      <AppText style={styles.label} accessible={false} importantForAccessibility="no">
        {label}
      </AppText>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        {...(Platform.OS === 'android' ? materialColors(value, colors) : {})}
        style={disabled && styles.disabled}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  label: { flex: 1 },
  disabled: { opacity: opacity.disabled },
});
