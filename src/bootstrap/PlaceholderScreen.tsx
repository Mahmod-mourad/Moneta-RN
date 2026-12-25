import { isDeviceLockSet } from '@modules/moneta-device';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';

import { colors, spacing, typography } from '@/design-system/tokens';

/** Module 0 only: proves that the app and its native code run. Module 1 replaces it with the tabs. */
export function PlaceholderScreen() {
  const palette = useColorScheme() === 'dark' ? colors.dark : colors.light;
  const lock = isDeviceLockSet() ? 'on' : 'off';
  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.textPrimary }]}>
        Moneta
      </Text>
      <Text style={{ color: palette.textPrimary }}>{`Device lock: ${lock}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    gap: spacing.md,
  },
  title: typography.title,
});
