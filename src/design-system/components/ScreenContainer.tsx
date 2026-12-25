import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme';
import { spacing } from '../tokens';

export interface ScreenContainerProps {
  children: ReactNode;
  /** False when the content scrolls by itself, such as a list. */
  scrolls?: boolean;
  /**
   * The sides that keep clear of notches and system bars. By default only left and right: the
   * header and the tab bar already keep the top and the bottom clear.
   */
  edges?: readonly Edge[];
  testID?: string;
}

const SIDE_EDGES: readonly Edge[] = ['left', 'right'];

/** The frame of every screen: background, safe area, keyboard and scrolling. */
export function ScreenContainer(props: ScreenContainerProps) {
  const { children, scrolls = true, edges = SIDE_EDGES, testID = 'screen' } = props;
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={edges}
      testID={testID}
      style={[styles.fill, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        {scrolls ? (
          <ScrollView
            testID={`${testID}-scroll`}
            keyboardShouldPersistTaps="handled"
            contentInsetAdjustmentBehavior="automatic"
            contentContainerStyle={styles.content}
          >
            {children}
          </ScrollView>
        ) : (
          children
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Sections sit further apart than the rows inside one.
  content: { padding: spacing.md, gap: spacing.lg },
});
