import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { radius, spacing } from '../tokens';

/**
 * One row of a `Group` that is too long to draw at once. Each row carries its own piece of the
 * surface, so a list can draw only those on screen.
 */
export function GroupedRow(props: { isFirst: boolean; isLast: boolean; children: ReactNode }) {
  const { isFirst, isLast, children } = props;
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.row,
        { backgroundColor: colors.surface },
        isFirst && styles.first,
        isLast && styles.last,
      ]}
    >
      {isFirst ? null : <View style={[styles.separator, { backgroundColor: colors.border }]} />}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderCurve: 'continuous', overflow: 'hidden' },
  first: { borderTopStartRadius: radius.md, borderTopEndRadius: radius.md },
  last: { borderBottomStartRadius: radius.md, borderBottomEndRadius: radius.md },
  separator: { height: StyleSheet.hairlineWidth, marginStart: spacing.md },
});
