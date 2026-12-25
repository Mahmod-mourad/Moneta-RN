import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '../theme';
import { radius, spacing } from '../tokens';

/**
 * A surface for something that really is one object, such as an account. Rows and settings belong
 * in a `Group`.
 */
export function Card({ style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return <View {...rest} style={[styles.card, { backgroundColor: colors.surface }, style]} />;
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, borderRadius: radius.lg, borderCurve: 'continuous' },
});
