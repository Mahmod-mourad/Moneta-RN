import type { Ref } from 'react';
import {
  Platform,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
} from 'react-native';

import { useFollowedField } from '../keyboard-scroller';
import { useTheme } from '../theme';
import { borderWidth, minTouchTarget, radius, spacing, typography } from '../tokens';
import { useAnnounce } from '../use-announce';
import { AppText } from './AppText';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  /** To move the keyboard to this field. */
  ref?: Ref<TextInputInstance>;
  label: string;
  /** Shown under the field, given to screen readers as its hint and announced. */
  error?: string | undefined;
  /** How often it was wrong. The same words are announced again when this goes up. */
  tries?: number;
}

/** A text field with a visible label and an error line. The error is words, not colour alone. */
export function TextField({ label, error, tries, ...input }: TextFieldProps) {
  const { colors } = useTheme();
  useAnnounce(error, tries);
  const { frameProps, inputProps } = useFollowedField(input);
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
        // Android measures an empty field without the text size of the phone, and the form would
        // move with the first letter.
        {...(Platform.OS === 'android' ? { placeholder: ' ' } : {})}
        {...input}
        {...inputProps}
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
