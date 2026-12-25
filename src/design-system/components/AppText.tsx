import { StyleSheet, Text, type TextProps } from 'react-native';

import { useTheme } from '../theme';
import { type ColorRole, dynamicTypeRamp, typography } from '../tokens';

export interface AppTextProps extends TextProps {
  variant?: keyof typeof typography;
  tone?: ColorRole;
}

/** Text with a size from the type scale and a colour by role. It grows with the system text size. */
export function AppText({ variant = 'body', tone = 'textPrimary', style, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  return (
    <Text
      dynamicTypeRamp={dynamicTypeRamp[variant]}
      {...rest}
      style={[styles[variant], { color: colors[tone] }, style]}
    />
  );
}

const styles = StyleSheet.create(typography);
