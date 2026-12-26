import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { radius, spacing } from '../tokens';

/**
 * One row of a `Group` that is too long to draw at once. Each row carries its own piece of the
 * surface, so a list can draw only those on screen.
 *
 * The line above a row lies on the row and takes no room, so every row is equally tall. FlashList
 * takes heights for equal that are one pixel apart. Rows with a line would then overlap by that
 * pixel, and the row above covers some of the lines.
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
      {children}
      {isFirst ? null : (
        <View
          testID="row-line"
          pointerEvents="none"
          style={[styles.separator, { backgroundColor: colors.border }]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderCurve: 'continuous', overflow: 'hidden' },
  first: { borderTopStartRadius: radius.md, borderTopEndRadius: radius.md },
  last: { borderBottomStartRadius: radius.md, borderBottomEndRadius: radius.md },
  separator: {
    position: 'absolute',
    top: 0,
    start: spacing.md,
    end: 0,
    height: StyleSheet.hairlineWidth,
  },
});
