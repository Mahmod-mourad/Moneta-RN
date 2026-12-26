import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { spacing } from '../tokens';
import { AppText } from './AppText';
import { StateLayout } from './StateLayout';

/** A shorter wait needs no words. They would only flash, as they did at each start. */
const SHORT_MS = 400;

function useIsLong(): boolean {
  const [isLong, setIsLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLong(true);
    }, SHORT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return isLong;
}

/**
 * In the same place as the empty and the failed state, so nothing jumps when loading ends.
 * For the first load only: never between two states of a screen that already shows content. One
 * element for screen readers.
 */
export function LoadingView({ message }: { message: string }) {
  const { colors } = useTheme();
  const isLong = useIsLong();
  return (
    <StateLayout>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={message}
        accessibilityState={{ busy: true }}
        style={[styles.loading, !isLong && styles.unseen]}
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
  // The phone does not read out what nobody can see.
  unseen: { opacity: 0 },
});
