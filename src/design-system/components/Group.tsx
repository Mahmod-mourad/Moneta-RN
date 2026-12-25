import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';
import { radius, spacing } from '../tokens';
import { AppText } from './AppText';

export interface GroupProps {
  title: string;
  children: ReactNode;
  /** A short note under the rows, about what choosing does. */
  footer?: string;
  accessibilityRole?: 'radiogroup';
  testID?: string;
}

/** Rows that belong together, on one surface and apart by hairlines, under a heading. */
export function Group(props: GroupProps) {
  const { title, children, footer, accessibilityRole, testID = 'group' } = props;
  const { colors } = useTheme();
  const rows = Children.toArray(children);
  return (
    <View style={styles.group}>
      <AppText variant="headline" accessibilityRole="header" style={styles.title}>
        {title}
      </AppText>
      <View
        testID={testID}
        {...(accessibilityRole === undefined ? {} : { accessibilityRole })}
        style={[styles.surface, { backgroundColor: colors.surface }]}
      >
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index === 0 ? null : (
              <View
                testID="group-separator"
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={[styles.separator, { backgroundColor: colors.border }]}
              />
            )}
            {row}
          </Fragment>
        ))}
      </View>
      {footer === undefined ? null : (
        <AppText variant="caption" tone="textSecondary" style={styles.title}>
          {footer}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  title: { paddingHorizontal: spacing.md },
  surface: { borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginStart: spacing.md },
});
