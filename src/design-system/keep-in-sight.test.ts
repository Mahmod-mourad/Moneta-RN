import { distanceToShow, FieldInSight } from './keep-in-sight';
import { spacing } from './tokens';

const at = (top: number, height: number) => ({
  measureInWindow: (tell: (x: number, y: number, width: number, height: number) => void) => {
    tell(0, top, 300, height);
  },
});

/** A scroll view from 100 to 700 that is already scrolled down by 50. */
function screenWith(field: ReturnType<typeof at> | null) {
  const scrollTo = jest.fn();
  const inSight = new FieldInSight();
  inSight.setScroll({ ...at(100, 600), scrollTo });
  inSight.scrolledTo(50);
  inSight.setField(field);
  return { inSight, scrollTo };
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
  const { inSight, scrollTo } = screenWith(at(500, 90));
  inSight.keyboardMoved(550);
  expect(scrollTo).toHaveBeenCalledWith({ y: 50 + 590 + spacing.sm - 550 });
});

it('scrolls again when an error makes the field taller', () => {
  const { inSight, scrollTo } = screenWith(at(440, 90));
  inSight.keyboardMoved(550);
  expect(scrollTo).not.toHaveBeenCalled();
  inSight.setField(at(440, 120));
  expect(scrollTo).toHaveBeenCalledWith({ y: 50 + 560 + spacing.sm - 550 });
});

it('does nothing when no field is typed in, or after typing ended', () => {
  const { inSight, scrollTo } = screenWith(null);
  inSight.keyboardMoved(200);
  inSight.setField(at(500, 90));
  scrollTo.mockClear();
  inSight.setField(null);
  inSight.show();
  expect(scrollTo).not.toHaveBeenCalled();
});

it('forgets a keyboard that closed', () => {
  const { inSight, scrollTo } = screenWith(null);
  inSight.keyboardMoved(200);
  inSight.keyboardMoved(Number.POSITIVE_INFINITY);
  inSight.setField(at(500, 90));
  expect(scrollTo).not.toHaveBeenCalled();
});
