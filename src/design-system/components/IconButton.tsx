import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { useTheme } from '../theme';
import { icon, minTouchTarget, opacity } from '../tokens';

export interface IconButtonProps {
  /** An SF Symbol for iOS and a Material symbol for Android. */
  name: SymbolViewProps['name'];
  /** What it does, for a screen reader. */
  label: string;
  onPress: () => void;
  testID?: string;
}

/**
 * A button without words, for a header or beside a value. On Android it has the colour of the icons
 * that the system draws in a header, on iOS that of everything that reacts to a tap.
 */
export function IconButton({ name, label, onPress, testID }: IconButtonProps) {
  const { colors } = useTheme();
  const tint = Platform.OS === 'android' ? colors.textPrimary : colors.accent;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{
        color: tint,
        alpha: opacity.ripple,
        borderless: true,
        radius: minTouchTarget / 2,
      }}
      style={({ pressed }) => [
        styles.button,
        pressed && Platform.OS === 'ios' && { opacity: opacity.pressed },
      ]}
    >
      <SymbolView name={name} size={icon.size} tintColor={tint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: minTouchTarget,
    minHeight: minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
