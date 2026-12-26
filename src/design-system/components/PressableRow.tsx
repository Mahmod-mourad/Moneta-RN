import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../theme';
import { minTouchTarget, opacity, spacing } from '../tokens';

export interface PressableRowProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** A row that reacts to a finger as the platform's own rows do: a ripple, or a darker surface. */
export function PressableRow({ style, children, ...rest }: PressableRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      {...rest}
      android_ripple={{ color: colors.textPrimary, alpha: opacity.ripple }}
      style={({ pressed }) => [
        styles.row,
        style,
        pressed && Platform.OS === 'ios' && { backgroundColor: colors.border },
      ]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
});
