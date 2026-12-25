import { createContext, type ReactNode, use } from 'react';
import { Platform, StyleSheet, type StyleProp, View, type ViewStyle } from 'react-native';

import type { Direction } from '@/core/language';

const DirectionContext = createContext<Direction>('ltr');

/** Lays out everything inside from left to right, or from right to left. */
export function DirectionProvider(props: { direction: Direction; children: ReactNode }) {
  const { direction, children } = props;
  return (
    <DirectionContext value={direction}>
      <View style={[styles.fill, { direction }]}>{children}</View>
    </DirectionContext>
  );
}

export const useDirection = (): Direction => use(DirectionContext);

/**
 * The styles of anything that scrolls up and down. On iOS React Native mirrors a right-to-left
 * scroll view with a transform, and its content back, so that a sideways list starts on the
 * right. Since iOS 26 the system draws a screen's large title inside the scroll view, where it
 * came out mirrored. Up and down needs no mirroring, so only the content is told the direction.
 */
export function useVerticalScroll(content?: StyleProp<ViewStyle>) {
  const direction = useDirection();
  if (Platform.OS !== 'ios') return { contentContainerStyle: content };
  return { style: styles.notMirrored, contentContainerStyle: [content, { direction }] };
}

const styles = StyleSheet.create({ fill: { flex: 1 }, notMirrored: { direction: 'ltr' } });
