import { type ReactNode, use } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import { type Edge, SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { useDirection } from '../direction';

export interface SafeAreaProps {
  children: ReactNode;
  /** The sides that keep clear of notches and system bars. */
  edges: readonly Edge[];
  /** Not for padding: the room for the bars takes its place. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Room for notches and system bars. It is not the `SafeAreaView` of the library, because inside a
 * scroll view on Android 14 that one kept the old room when the phone was turned (version 5.11),
 * and the rows went under the system buttons. The provider does notice the turn.
 */
export function SafeArea({ children, edges, style, testID }: SafeAreaProps) {
  const insets = use(SafeAreaInsetsContext);
  const direction = useDirection();
  const room = (edge: Edge) => (edges.includes(edge) ? (insets?.[edge] ?? 0) : 0);
  // A notch is on the left or on the right, whatever the language. The two are translated here,
  // because on a phone in Arabic React Native would swap a plain `paddingLeft` by itself.
  const [start, end] =
    direction === 'rtl' ? (['right', 'left'] as const) : (['left', 'right'] as const);
  const padding = {
    paddingTop: room('top'),
    paddingBottom: room('bottom'),
    paddingStart: room(start),
    paddingEnd: room(end),
  };
  // Without `collapsable` React Native leaves this view out on iOS and puts its background beside
  // the scroll view. The header then does not find the scroll view, and a large title never shrinks.
  return (
    <View testID={testID} collapsable={false} style={[style, padding]}>
      {children}
    </View>
  );
}
