import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { spacing } from '../tokens';
import { AppText } from './AppText';
import { StateLayout } from './StateLayout';

/**
 * In the same place as the empty and the failed state, so nothing jumps when loading ends.
 * For the first load only: never between two states of a screen that already shows content. One
 * element for screen readers.
 */
export function LoadingView({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <StateLayout>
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
    </StateLayout>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: spacing.md },
  message: { textAlign: 'center' },
});
