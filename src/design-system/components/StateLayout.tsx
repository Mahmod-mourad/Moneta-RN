import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { useVerticalScroll } from '../direction';
import { spacing } from '../tokens';

function Centred({ children }: { children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  const { height } = useSafeAreaFrame();
  const scroll = useVerticalScroll([styles.content, { minHeight: height - top - bottom }]);
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" alwaysBounceVertical={false} {...scroll}>
      {children}
    </ScrollView>
  );
}

/**
 * Centres a state between the bars of its screen, and lets it scroll when large text makes it too
 * tall. The provider stands inside the screen on purpose: there it measures the header and the
 * tab bar, and not only the notch.
 */
export function StateLayout({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider>
      <Centred>{children}</Centred>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'center', padding: spacing.lg, gap: spacing.md },
});
