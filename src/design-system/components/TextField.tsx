import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { useStaysInSight } from '../keep-in-sight';
import { useTheme } from '../theme';
import { borderWidth, minTouchTarget, radius, spacing, typography } from '../tokens';
import { useAnnounce } from '../use-announce';
import { AppText } from './AppText';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  /** Shown under the field, given to screen readers as its hint and announced. */
  error?: string | undefined;
}

/** A text field with a visible label and an error line. The error is words, not colour alone. */
export function TextField({
  label,
  error,
  onFocus,
  onBlur,
  onChangeText,
  ...input
}: TextFieldProps) {
  const { colors } = useTheme();
  useAnnounce(error);
  const { frameProps, typingStarted, typed, typingEnded } = useStaysInSight();
  const look = {
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    borderColor: error === undefined ? colors.border : colors.danger,
    borderWidth: error === undefined ? borderWidth.thin : borderWidth.thick,
  };
  return (
    <View {...frameProps} style={styles.field}>
      <AppText variant="caption" tone="textSecondary">
        {label}
      </AppText>
      <TextInput
        // Without these Android draws the cursor and the selection in its own green.
        cursorColor={colors.accent}
        selectionColor={colors.accent}
        {...input}
        onFocus={(event) => {
          typingStarted();
          onFocus?.(event);
        }}
        onChangeText={(text) => {
          onChangeText?.(text);
          typed();
        }}
        onBlur={(event) => {
          typingEnded();
          onBlur?.(event);
        }}
        accessibilityLabel={label}
        {...(error === undefined ? {} : { accessibilityHint: error })}
        style={[styles.input, look]}
      />
      {error === undefined ? null : (
        <AppText variant="caption" tone="danger" accessibilityRole="alert">
          {error}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  input: {
    ...typography.body,
    minHeight: minTouchTarget,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
});
