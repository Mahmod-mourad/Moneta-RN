import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { spacing } from '../tokens';
import { AppText } from './AppText';

/**
 * For the first load only: never between two states of a screen that already shows content. One
 * element for screen readers.
 */
export function LoadingView({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      accessibilityState={{ busy: true }}
      style={styles.loading}
    >
      <ActivityIndicator color={colors.accent} />
      <AppText tone="textSecondary" style={styles.message}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  message: { textAlign: 'center' },
});
