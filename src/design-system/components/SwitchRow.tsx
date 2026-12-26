import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, opacity, spacing } from '../tokens';
import { AppText } from './AppText';

export interface SwitchRowProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
}

/** Only the switch reacts, and it says the words, so a screen reader does not stop here twice. */
function AppleRow({ label, value, onChange, disabled, testID }: SwitchRowProps) {
  return (
    <View style={styles.row}>
      <AppText style={styles.label} accessible={false} importantForAccessibility="no">
        {label}
      </AppText>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        style={disabled === true && styles.disabled}
      />
    </View>
  );
}

/** The whole row reacts, so it is the switch for a screen reader and for a keyboard too. */
function MaterialRow({ label, value, onChange, disabled, testID }: SwitchRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: disabled === true }}
      disabled={disabled}
      onPress={() => {
        onChange(!value);
      }}
      android_ripple={{ color: colors.textPrimary, alpha: opacity.ripple }}
      style={styles.row}
    >
      <AppText style={styles.label}>{label}</AppText>
      <Switch
        testID="native-switch"
        importantForAccessibility="no"
        focusable={false}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.accent, false: colors.border }}
        thumbColor={value ? colors.onAccent : colors.textSecondary}
        style={disabled === true && styles.disabled}
      />
    </Pressable>
  );
}

/**
 * A setting that is on or off. The switch is the platform's own, and so is what reacts to a tap:
 * only the switch on iOS, the whole row on Android.
 */
export function SwitchRow(props: SwitchRowProps) {
  return Platform.OS === 'android' ? <MaterialRow {...props} /> : <AppleRow {...props} />;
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
