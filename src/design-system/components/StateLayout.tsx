import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { useVerticalScroll } from '../direction';
import { spacing } from '../tokens';
import { SafeArea } from './SafeArea';
import type { PullToRefresh } from './ScreenContainer';

export interface StateLayoutProps {
  children: ReactNode;
  /** What to know about the state, such as that it is old. At the top, as above a list. */
  notices?: ReactNode;
  /** Pulling the state down asks for new data. */
  refresh?: PullToRefresh;
}

const SIDES = ['left', 'right'] as const;

function Centred({ children, notices, refresh }: StateLayoutProps) {
  const { top, bottom } = useSafeAreaInsets();
  const { height } = useSafeAreaFrame();
  const scroll = useVerticalScroll({ minHeight: height - top - bottom });
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      // Or the first tap on a button would only close the keyboard of a search.
      keyboardShouldPersistTaps="handled"
      // Content that fits can be pulled only when it is allowed to move.
      alwaysBounceVertical={refresh !== undefined}
      {...(refresh && { refreshControl: <RefreshControl {...refresh} /> })}
      {...scroll}
    >
      <SafeArea testID="state" edges={SIDES} style={styles.fill}>
        <View style={styles.notices}>{notices}</View>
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
export function StateLayout(props: StateLayoutProps) {
  return (
    <SafeAreaProvider>
      <Centred {...props} />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  notices: { paddingHorizontal: spacing.md, gap: spacing.sm },
  words: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg, gap: spacing.md },
});
