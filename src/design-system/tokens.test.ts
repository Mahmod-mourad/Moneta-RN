/**
 * Ported from the iOS app, `Packages/DesignSystem/Tests/DesignSystemTests/ContrastTests.swift`.
 * The Increase Contrast cases wait for module 11.
 */
import { colors, type ColorRole, minTouchTargetFor, opacity } from './tokens';

const channel = (hex: string, start: number): number => {
  const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

/** WCAG relative luminance of `#rrggbb`. */
const luminance = (hex: string): number =>
  0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);

const contrast = (first: string, second: string): number => {
  const [low = 0, high = 0] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
};

const pairs: [ColorRole, ColorRole][] = [
  ['textPrimary', 'background'],
  ['textPrimary', 'surface'],
  ['textSecondary', 'background'],
  ['textSecondary', 'surface'],
  ['onAccent', 'accent'],
  ['onAccent', 'danger'],
  ['accent', 'background'],
  ['accent', 'surface'],
  ['danger', 'background'],
  ['danger', 'surface'],
  ['success', 'surface'],
];

/** `top` over `bottom`, as see-through as Android draws a touch. */
const touched = (top: string, bottom: string): string =>
  [1, 3, 5].reduce((hex, start) => {
    const part = (color: string) => Number.parseInt(color.slice(start, start + 2), 16);
    const mixed = part(top) * opacity.ripple + part(bottom) * (1 - opacity.ripple);
    return hex + Math.round(mixed).toString(16).padStart(2, '0');
  }, '#');

const touches: [ColorRole, ColorRole][] = [
  ['onAccent', 'accent'],
  ['onAccent', 'danger'],
  ['accent', 'background'],
  ['textPrimary', 'surface'],
];

describe.each(['light', 'dark'] as const)('%s', (scheme) => {
  it.each(touches)(
    '%s on %s can be read while Android shows a touch or the focus',
    (text, fill) => {
      const role = colors[scheme];
      expect(contrast(role[text], touched(role[text], role[fill]))).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(pairs)('%s on %s meets AA', (text, background) => {
    expect(contrast(colors[scheme][text], colors[scheme][background])).toBeGreaterThanOrEqual(4.5);
  });
});

it('measures black on white as 21', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 2);
});

it.each([
  ['ios', 44],
  ['android', 48],
] as const)('keeps touch targets on %s at %s or more', (os, size) => {
  expect(minTouchTargetFor(os)).toBe(size);
});
