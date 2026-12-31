import { SymbolView } from 'expo-symbols';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTheme } from '../theme';
import { borderWidth, mark } from '../tokens';
import { AppText } from './AppText';
import { PressableRow } from './PressableRow';

export interface ChoiceRowProps {
  label: string;
  /** A short line under the label. */
  note?: string;
  selected: boolean;
  onSelect: () => void;
  /** True when more than one of the set can be chosen. */
  isOneOfMany?: boolean;
  testID?: string;
}

/** Grows with the text beside it, as the system's own does. */
function Checkmark({ selected }: { selected: boolean }) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const size = mark.size * fontScale;
  return (
    <View style={[styles.mark, { width: size, height: size }]}>
      {selected ? (
        <SymbolView
          testID="choice-mark"
          name={{ ios: 'checkmark' }}
          weight="semibold"
          size={mark.check * fontScale}
          tintColor={colors.accent}
        />
      ) : null}
    </View>
  );
}

function Checkbox({ selected }: { selected: boolean }) {
  const { colors } = useTheme();
  return (
    <SymbolView
      {...(selected && { testID: 'choice-mark' })}
      name={{ android: selected ? 'check_box' : 'check_box_outline_blank' }}
      size={mark.box}
      tintColor={selected ? colors.accent : colors.textSecondary}
    />
  );
}

function RadioButton({ selected }: { selected: boolean }) {
  const { colors } = useTheme();
  const ring = selected ? colors.accent : colors.textSecondary;
  return (
    <View style={[styles.mark, styles.ring, { borderColor: ring }]}>
      {selected ? (
        <View testID="choice-mark" style={[styles.dot, { backgroundColor: colors.accent }]} />
      ) : null}
    </View>
  );
}

/**
 * One option of a set. Each platform has its own habit: a checkmark after the words on iOS, a
 * radio button or a checkbox before them on Android.
 */
export function ChoiceRow(props: ChoiceRowProps) {
  const { label, note, selected, onSelect, isOneOfMany = false, testID } = props;
  const Mark = isOneOfMany ? Checkbox : RadioButton;
  const android = Platform.OS === 'android';
  return (
    <PressableRow
      accessibilityRole={isOneOfMany ? 'checkbox' : 'radio'}
      accessibilityLabel={[label, ...(note === undefined ? [] : [note])].join(', ')}
      accessibilityState={{ checked: selected }}
      testID={testID}
      onPress={onSelect}
    >
      {android ? <Mark selected={selected} /> : null}
      <View style={styles.label}>
        <AppText>{label}</AppText>
        {note === undefined ? null : (
          <AppText variant="caption" tone="textSecondary">
            {note}
          </AppText>
        )}
      </View>
      {android ? null : <Checkmark selected={selected} />}
    </PressableRow>
  );
}

const styles = StyleSheet.create({
  label: { flex: 1 },
  mark: {
    width: mark.size,
    height: mark.size,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: { borderRadius: mark.size / 2, borderWidth: borderWidth.thick },
  dot: { width: mark.dot, height: mark.dot, borderRadius: mark.dot / 2 },
});
