import { type ReactNode, useRef, useState } from 'react';
import {
  type HostInstance,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { useVerticalScroll } from '../direction';
import { FieldInSightContext, useFieldInSight } from '../keep-in-sight';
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

/**
 * Keeps the content above the keyboard on Android, where a scroll view does not do so by itself.
 * The view has to be told how far down the window it starts, or a header hides that much of it.
 */
function AboveKeyboard({ children }: { children: ReactNode }) {
  const place = useRef<HostInstance>(null);
  const [top, setTop] = useState(0);
  if (Platform.OS === 'ios') return children;
  const measure = () => {
    place.current?.measureInWindow((_x, y) => {
      setTop(y);
    });
  };
  return (
    <View ref={place} onLayout={measure} style={styles.fill}>
      <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={top} style={styles.fill}>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}

function Scrolling({ testID, children }: { testID: string; children: ReactNode }) {
  const scroll = useVerticalScroll(styles.content);
  const { inSight, scrollProps } = useFieldInSight();
  return (
    <FieldInSightContext value={inSight}>
      <ScrollView
        testID={testID}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        {...scroll}
        {...scrollProps}
      >
        {children}
      </ScrollView>
    </FieldInSightContext>
  );
}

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
      <AboveKeyboard>
        {scrolls ? <Scrolling testID={`${testID}-scroll`}>{children}</Scrolling> : children}
      </AboveKeyboard>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Sections sit further apart than the rows inside one.
  content: { padding: spacing.md, gap: spacing.lg },
});
