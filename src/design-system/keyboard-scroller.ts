import { createContext, use, useEffect, useRef, useState } from 'react';
import {
  type HostInstance,
  Keyboard,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type TextInputProps,
} from 'react-native';

import { spacing } from './tokens';

interface Edges {
  top: number;
  bottom: number;
}

/**
 * How far to scroll so that a field ends a little above `view.bottom`. A field taller than the
 * view keeps its top, which holds the label, in sight. On iOS the header still covers that top.
 */
export function distanceToShow(field: Edges, view: Edges): number {
  const hidden = field.bottom + spacing.sm - view.bottom;
  return Math.max(0, Math.min(hidden, field.top - view.top));
}

type Measured = Pick<HostInstance, 'measureInWindow'>;

/**
 * Both systems scroll until the cursor is above the keyboard and stop there, so the lower edge
 * of the field and its error message stay hidden. This scrolls the rest of the way.
 *
 * `react-native-keyboard-controller` does this too, and is the better choice once something has to
 * move together with the keyboard, such as a bar that sits on it. For these last few points it
 * would add a native module and a provider around the whole app.
 */
export class KeyboardScroller {
  private scroll: (Measured & Pick<ScrollViewInstance, 'scrollTo'>) | null = null;
  private field: Measured | null = null;
  private offset = 0;
  private fields = 0;
  /** A keyboard that was open before this screen tells nobody that it opens. */
  private keyboardTop = Keyboard.metrics()?.screenY ?? Number.POSITIVE_INFINITY;

  /** `onFields` hears whether this screen has a field at all. */
  constructor(private readonly onFields: (hasFields: boolean) => void = () => undefined) {}

  /** A field appeared. Gives back what to call when it is gone. */
  readonly addField = () => {
    this.fields += 1;
    this.onFields(true);
    return () => {
      this.fields -= 1;
      this.onFields(this.fields > 0);
    };
  };

  readonly setScroll = (scroll: KeyboardScroller['scroll']) => {
    this.scroll = scroll;
  };

  readonly scrolledTo = (offset: number) => {
    this.offset = offset;
  };

  readonly keyboardMoved = (top: number) => {
    this.keyboardTop = top;
    this.show();
  };

  /** The field that is typed in now, or null when that ends. */
  readonly setField = (field: Measured | null) => {
    this.field = field;
    this.show();
  };

  /** To be called when something changed its size or place. */
  readonly show = () => {
    this.field?.measureInWindow((_left, top, _width, height) => {
      this.scroll?.measureInWindow((_viewLeft, viewTop, _viewWidth, viewHeight) => {
        const bottom = Math.min(viewTop + viewHeight, this.keyboardTop);
        const distance = distanceToShow({ top, bottom: top + height }, { top: viewTop, bottom });
        if (distance > 0) this.scroll?.scrollTo({ y: this.offset + distance });
      });
    });
  };
}

/** Null for a field outside a scrolling screen: there is nothing to scroll. */
export const KeyboardScrollerContext = createContext<KeyboardScroller | null>(null);

/** For a scroll view: the props that keep the field being typed in above the keyboard. */
export function useKeyboardScroller() {
  const [hasFields, setHasFields] = useState(false);
  const [scroller] = useState(() => new KeyboardScroller(setHasFields));
  useEffect(() => {
    const opened = Keyboard.addListener('keyboardDidShow', (event) => {
      scroller.keyboardMoved(event.endCoordinates.screenY);
    });
    const closed = Keyboard.addListener('keyboardDidHide', () => {
      scroller.keyboardMoved(Number.POSITIVE_INFINITY);
    });
    return () => {
      opened.remove();
      closed.remove();
    };
  }, [scroller]);
  const scrollProps = {
    ref: scroller.setScroll,
    // Not without a field. On iOS every screen with this moves when a keyboard does, also one that
    // belongs to the screen before, and Home would open with its first lines under the header.
    automaticallyAdjustKeyboardInsets: hasFields,
    // On Android the keyboard makes the scroll view shorter, a moment after it opened.
    onLayout: scroller.show,
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scroller.scrolledTo(event.nativeEvent.contentOffset.y);
    },
  };
  return { scroller, scrollProps };
}

type Typing = Pick<TextInputProps, 'onFocus' | 'onChangeText' | 'onBlur'>;

/** For a field: the props of its input, and of its frame, which holds the label and the error. */
export function useFollowedField({ onFocus, onChangeText, onBlur }: Typing) {
  const scroller = use(KeyboardScrollerContext);
  const frame = useRef<HostInstance>(null);
  useEffect(() => scroller?.addField(), [scroller]);
  const inputProps: Required<Typing> = {
    onFocus: (event) => {
      scroller?.setField(frame.current);
      onFocus?.(event);
    },
    // Android stops a scroll that is still moving to follow the cursor, so each change asks again.
    onChangeText: (text) => {
      onChangeText?.(text);
      scroller?.show();
    },
    onBlur: (event) => {
      scroller?.setField(null);
      onBlur?.(event);
    },
  };
  // The frame grows when an error appears.
  return { frameProps: { ref: frame, onLayout: scroller?.show }, inputProps };
}
