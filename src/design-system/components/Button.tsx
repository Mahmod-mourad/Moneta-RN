import { ActivityIndicator, Platform, Pressable, StyleSheet } from 'react-native';

import { useTheme } from '../theme';
import {
  type ColorRole,
  headerTextScale,
  minTouchTarget,
  opacity,
  radius,
  spacing,
  transparent,
} from '../tokens';
import { AppText } from './AppText';

/** `secondary` is text only. `destructive` is for something that cannot be undone. */
export type ButtonKind = 'primary' | 'secondary' | 'destructive';

export interface ButtonProps {
  title: string;
  /** For a screen reader, when the title does not say what the button belongs to. */
  spokenAs?: string;
  onPress: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  /** Shows a spinner and ignores taps. */
  loading?: boolean;
  /** A header has a fixed height, so the words stop growing where they would be cut. */
  isInHeader?: boolean;
  testID?: string;
}

const LOOK: Record<ButtonKind, { fill: ColorRole | null; content: ColorRole }> = {
  primary: { fill: 'accent', content: 'onAccent' },
  secondary: { fill: null, content: 'accent' },
  destructive: { fill: 'danger', content: 'onAccent' },
};

export function Button(props: ButtonProps) {
  const { title, spokenAs = title, onPress, kind = 'primary', testID } = props;
  const { disabled = false, loading = false, isInHeader = false } = props;
  const { colors } = useTheme();
  const { fill, content } = LOOK[kind];
  const blocked = disabled || loading;
  const look = { backgroundColor: fill === null ? transparent : colors[fill] };
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={spokenAs}
      accessibilityState={{ disabled: blocked, busy: loading }}
      disabled={blocked}
      onPress={onPress}
      android_ripple={{ color: colors[content], alpha: opacity.ripple, foreground: true }}
      style={({ pressed }) => [
        styles.button,
        look,
        pressed && Platform.OS === 'ios' && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {loading ? <ActivityIndicator color={colors[content]} /> : null}
      <AppText
        variant="headline"
        tone={content}
        style={styles.title}
        {...(isInHeader && { maxFontSizeMultiplier: headerTextScale })}
      >
        {title}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // A title that wraps at a large text size stays centred.
  title: { textAlign: 'center', flexShrink: 1 },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
});
