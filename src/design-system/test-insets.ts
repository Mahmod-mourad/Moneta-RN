import type { EdgeInsets } from 'react-native-safe-area-context';

/** Where a phone has a notch or system bars, clockwise from the top. */
export const insetsOf = (...sizes: [number, number, number, number]) =>
  Object.fromEntries(
    ['top', 'right', 'bottom', 'left'].map((edge, index) => [edge, sizes[index]]),
  ) as unknown as EdgeInsets;
