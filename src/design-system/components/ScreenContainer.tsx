import { type ReactNode, useRef, useState } from 'react';
import {
  type HostInstance,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import type { Edge } from 'react-native-safe-area-context';

import { useVerticalScroll } from '../direction';
import { KeyboardScrollerContext, useKeyboardScroller } from '../keyboard-scroller';
import { useTheme } from '../theme';
import { spacing } from '../tokens';
import { SafeArea } from './SafeArea';

export interface PullToRefresh {
  refreshing: boolean;
  onRefresh: () => void;
}

export interface ScreenContainerProps {
  children: ReactNode;
  /**
   * False when the content scrolls by itself, such as a list or a `StateLayout`. It then reaches
   * both sides of the screen, and keeps its own content clear of a notch there.
   */
  scrolls?: boolean;
  /**
   * The sides that keep clear of notches and system bars. By default only left and right: the
   * header and the tab bar already keep the top and the bottom clear. With `scrolls={false}` the
   * sides are left to the content.
   */
  edges?: readonly Edge[];
  /** Pulling the content down asks for new data. */
  refresh?: PullToRefresh;
  /**
   * False when the only field is at the top, where no keyboard covers it. iOS moves a screen that
   * follows the keyboard each time the keyboard changes its height, and after two or three questions
   * the field was under the header. A drag then closes the keyboard, to read what is under it.
   */
  followsKeyboard?: boolean;
  testID?: string;
}

const AT_THE_TOP = {
  automaticallyAdjustKeyboardInsets: false,
  keyboardDismissMode: 'on-drag',
} as const;

const SIDE_EDGES: readonly Edge[] = ['left', 'right'];
const isSide = (edge: Edge) => SIDE_EDGES.includes(edge);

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

interface ScrollingProps {
  refresh: PullToRefresh | undefined;
  testID: string;
  edges: readonly Edge[];
  followsKeyboard: boolean;
  children: ReactNode;
}

/**
 * Reaches both sides of the screen, so that the header above it does too and the scroll bar is
 * at the edge. Only the content keeps clear of a notch at the side.
 */
function Scrolling(props: ScrollingProps) {
  const { testID, edges, refresh, followsKeyboard, children } = props;
  const scroll = useVerticalScroll();
  const { scroller, scrollProps } = useKeyboardScroller();
  return (
    <KeyboardScrollerContext value={scroller}>
      <ScrollView
        testID={testID}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        {...(refresh && { refreshControl: <RefreshControl {...refresh} /> })}
        {...scroll}
        {...scrollProps}
        {...(!followsKeyboard && AT_THE_TOP)}
      >
        <SafeArea testID={`${testID}-content`} edges={edges}>
          <View style={styles.content}>{children}</View>
        </SafeArea>
      </ScrollView>
    </KeyboardScrollerContext>
  );
}

/** The frame of every screen: background, safe area, keyboard and scrolling. */
export function ScreenContainer(props: ScreenContainerProps) {
  const { children, scrolls = true, edges = SIDE_EDGES, testID = 'screen' } = props;
  const { refresh, followsKeyboard = true } = props;
  const { colors } = useTheme();
  return (
    <SafeArea
      edges={edges.filter((edge) => !isSide(edge))}
      testID={testID}
      style={[styles.fill, { backgroundColor: colors.background }]}
    >
      <AboveKeyboard>
        {scrolls ? (
          <Scrolling
            testID={`${testID}-scroll`}
            edges={edges.filter(isSide)}
            refresh={refresh}
            followsKeyboard={followsKeyboard}
          >
            {children}
          </Scrolling>
        ) : (
          children
        )}
      </AboveKeyboard>
    </SafeArea>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Sections sit further apart than the rows inside one.
  content: { padding: spacing.md, gap: spacing.lg },
});
