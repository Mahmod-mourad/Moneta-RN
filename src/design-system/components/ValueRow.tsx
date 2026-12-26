import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { minTouchTarget, spacing } from '../tokens';
import { AppText } from './AppText';

export interface ValueRowProps {
  label: string;
  /** A short line under the label. */
  note?: string;
  /** Text, or an element such as an amount. */
  value: ReactNode;
  testID?: string;
}

/**
 * A name and what belongs to it, read aloud as one thing. When both do not fit beside each other
 * the value goes under the name, so large text is never cut.
 */
export function ValueRow({ label, note, value, testID }: ValueRowProps) {
  return (
    <View accessible testID={testID} style={styles.row}>
      <View style={styles.names}>
        <AppText>{label}</AppText>
        {note === undefined ? null : (
          <AppText variant="caption" tone="textSecondary">
            {note}
          </AppText>
        )}
      </View>
      {typeof value === 'string' ? <AppText tone="textSecondary">{value}</AppText> : value}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  names: { flexShrink: 1 },
});
