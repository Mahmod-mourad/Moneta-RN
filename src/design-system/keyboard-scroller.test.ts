import { Keyboard } from 'react-native';

import { distanceToShow, KeyboardScroller } from './keyboard-scroller';
import { spacing } from './tokens';

const at = (top: number, height: number) => ({
  measureInWindow: (tell: (x: number, y: number, width: number, height: number) => void) => {
    tell(0, top, 300, height);
  },
});

/** A scroll view from 100 to 700 that is already scrolled down by 50. */
function screenWith(field: ReturnType<typeof at> | null) {
  const scrollTo = jest.fn();
  const scroller = new KeyboardScroller();
  scroller.setScroll({ ...at(100, 600), scrollTo });
  scroller.scrolledTo(50);
  scroller.setField(field);
  return { scroller, scrollTo };
}

describe('distanceToShow', () => {
  const view = { top: 100, bottom: 700 };

  it('is nothing for a field that is in sight', () => {
    expect(distanceToShow({ top: 200, bottom: 300 }, view)).toBe(0);
  });

  it('leaves a gap under the field', () => {
    expect(distanceToShow({ top: 650, bottom: 700 }, view)).toBe(spacing.sm);
  });

  it('never pushes the label of a tall field out at the top', () => {
    expect(distanceToShow({ top: 300, bottom: 1200 }, view)).toBe(200);
    expect(distanceToShow({ top: 90, bottom: 1200 }, view)).toBe(0);
  });
});

it('does not move while the field is in sight', () => {
  const { scrollTo } = screenWith(at(300, 90));
  expect(scrollTo).not.toHaveBeenCalled();
});

it('scrolls on from where it is when the keyboard covers the field', () => {
  const { scroller, scrollTo } = screenWith(at(500, 90));
  scroller.keyboardMoved(550);
  expect(scrollTo).toHaveBeenCalledWith({ y: 50 + 590 + spacing.sm - 550 });
});

it('scrolls for a taller field that did not need it before', () => {
  const { scroller, scrollTo } = screenWith(at(440, 90));
  scroller.keyboardMoved(550);
  expect(scrollTo).not.toHaveBeenCalled();
  scroller.setField(at(440, 120));
  expect(scrollTo).toHaveBeenCalledWith({ y: 50 + 560 + spacing.sm - 550 });
});

it('does nothing when no field is typed in, or after typing ended', () => {
  const { scroller, scrollTo } = screenWith(null);
  scroller.keyboardMoved(200);
  scroller.setField(at(500, 90));
  scrollTo.mockClear();
  scroller.setField(null);
  scroller.show();
  expect(scrollTo).not.toHaveBeenCalled();
});

it('forgets a keyboard that closed', () => {
  const { scroller, scrollTo } = screenWith(null);
  scroller.keyboardMoved(200);
  scroller.keyboardMoved(Number.POSITIVE_INFINITY);
  scroller.setField(at(500, 90));
  expect(scrollTo).not.toHaveBeenCalled();
});

it('knows a keyboard that was open before the screen was', () => {
  jest
    .spyOn(Keyboard, 'metrics')
    .mockReturnValue({ screenX: 0, screenY: 550, width: 300, height: 300 });
  const { scrollTo } = screenWith(at(500, 90));
  expect(scrollTo).toHaveBeenCalledWith({ y: 50 + 590 + spacing.sm - 550 });
  jest.restoreAllMocks();
});
