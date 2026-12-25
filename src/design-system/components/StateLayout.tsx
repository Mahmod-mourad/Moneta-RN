import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { useVerticalScroll } from '../direction';
import { spacing } from '../tokens';
import { SafeArea } from './SafeArea';

const SIDES = ['left', 'right'] as const;

function Centred({ children }: { children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  const { height } = useSafeAreaFrame();
  const scroll = useVerticalScroll([styles.content, { minHeight: height - top - bottom }]);
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" alwaysBounceVertical={false} {...scroll}>
      <SafeArea testID="state" edges={SIDES}>
        <View style={styles.words}>{children}</View>
      </SafeArea>
    </ScrollView>
  );
}

/**
 * Centres a state between the bars of its screen, and lets it scroll when large text makes it too
 * tall. The provider stands inside the screen on purpose: there it measures the header and the
 * tab bar, and not only the notch.
 *
 * It fills its parent, so that parent needs a height of its own: a screen has one, a row of a list
 * does not. There, use `StateText` and a button.
 */
export function StateLayout({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider>
      <Centred>{children}</Centred>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'center' },
  words: { padding: spacing.lg, gap: spacing.md },
});
