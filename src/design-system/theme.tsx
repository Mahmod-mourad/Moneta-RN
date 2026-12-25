import { Platform, useColorScheme } from 'react-native';

import { type ColorScheme, type ThemeColors, themeColors } from './tokens';

/**
 * The colours for the scheme the app is in. A chosen appearance reaches the platform itself (see
 * Settings), so nothing is forced here.
 */
export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: themeColors(Platform.OS, scheme) };
}
