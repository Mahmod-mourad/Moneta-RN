import { StyleSheet, Text, useColorScheme, View } from 'react-native';

import { colors, spacing, typography } from '@/design-system/tokens';

/** Module 0 only: proves that the app runs. Module 1 replaces it with the tabs. */
export function PlaceholderScreen() {
  const palette = useColorScheme() === 'dark' ? colors.dark : colors.light;
  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>
        Moneta
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.md },
  title: { fontSize: typography.title },
});
