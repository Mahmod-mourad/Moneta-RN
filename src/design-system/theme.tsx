import { createContext, type ReactNode, useContext } from 'react';
import { Platform, useColorScheme } from 'react-native';

import { type ColorScheme, type ThemeColors, themeColors } from './tokens';

const SchemeOverride = createContext<ColorScheme | undefined>(undefined);

/** Forces a scheme on everything below. Without it, or with no scheme, the phone decides. */
export function ThemeProvider({
  scheme,
  children,
}: {
  scheme?: ColorScheme | undefined;
  children: ReactNode;
}) {
  return <SchemeOverride value={scheme}>{children}</SchemeOverride>;
}

export function useTheme(): { scheme: ColorScheme; colors: ThemeColors } {
  const forced = useContext(SchemeOverride);
  const system = useColorScheme();
  const scheme = forced ?? (system === 'dark' ? 'dark' : 'light');
  return { scheme, colors: themeColors(Platform.OS, scheme, forced === undefined) };
}
