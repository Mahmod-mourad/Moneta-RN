import { useWindowDimensions } from 'react-native';

/** iOS starts its accessibility sizes at 1.786. Android 14 goes up to 2. */
const LARGE_TEXT = 1.6;

/** True when the text is so large that things which stand side by side belong under each other. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= LARGE_TEXT;
}
