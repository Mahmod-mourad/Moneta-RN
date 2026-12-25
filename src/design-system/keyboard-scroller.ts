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
 * view keeps its top, which holds the label, in sight.
 */
export function distanceToShow(field: Edges, view: Edges): number {
  const hidden = field.bottom + spacing.sm - view.bottom;
  return Math.max(0, Math.min(hidden, field.top - view.top));
}

type Measured = Pick<HostInstance, 'measureInWindow'>;

/**
 * Both systems scroll until the cursor is above the keyboard and stop there, so the lower edge
 * of the field and its error message stay hidden. This scrolls the rest of the way.
 */
export class FieldInSight {
  private scroll: (Measured & Pick<ScrollViewInstance, 'scrollTo'>) | null = null;
  private field: Measured | null = null;
  private offset = 0;
  private keyboardTop = Number.POSITIVE_INFINITY;

  readonly setScroll = (scroll: FieldInSight['scroll']) => {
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

/** A field outside a scrolling screen has nothing to scroll. */
export const FieldInSightContext = createContext(new FieldInSight());

/** For a scroll view: the props that keep the field being typed in above the keyboard. */
export function useFieldInSight() {
  const [inSight] = useState(() => new FieldInSight());
  useEffect(() => {
    const opened = Keyboard.addListener('keyboardDidShow', (event) => {
      inSight.keyboardMoved(event.endCoordinates.screenY);
    });
    const closed = Keyboard.addListener('keyboardDidHide', () => {
      inSight.keyboardMoved(Number.POSITIVE_INFINITY);
    });
    return () => {
      opened.remove();
      closed.remove();
    };
  }, [inSight]);
  const scrollProps = {
    ref: inSight.setScroll,
    // On Android the keyboard makes the scroll view shorter, a moment after it opened.
    onLayout: inSight.show,
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      inSight.scrolledTo(event.nativeEvent.contentOffset.y);
    },
    scrollEventThrottle: 16,
  };
  return { inSight, scrollProps };
}

type Typing = Pick<TextInputProps, 'onFocus' | 'onChangeText' | 'onBlur'>;

/** For a field: the props of its input, and of its frame, which holds the label and the error. */
export function useStaysInSight({ onFocus, onChangeText, onBlur }: Typing) {
  const inSight = use(FieldInSightContext);
  const frame = useRef<HostInstance>(null);
  const inputProps: Required<Typing> = {
    onFocus: (event) => {
      inSight.setField(frame.current);
      onFocus?.(event);
    },
    // Android stops a scroll that is still moving to follow the cursor, so each change asks again.
    onChangeText: (text) => {
      onChangeText?.(text);
      inSight.show();
    },
    onBlur: (event) => {
      inSight.setField(null);
      onBlur?.(event);
    },
  };
  // The frame grows when an error appears.
  return { frameProps: { ref: frame, onLayout: inSight.show }, inputProps };
}
