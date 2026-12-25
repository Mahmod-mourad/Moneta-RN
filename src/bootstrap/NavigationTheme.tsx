import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import type { ReactNode } from 'react';

import { useTheme } from '@/design-system';
import { colors } from '@/design-system/tokens';

/** Headers follow the scheme, with the brand's accent for their buttons. */
export function NavigationTheme({ children }: { children: ReactNode }) {
  const { scheme } = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = { ...base, colors: { ...base.colors, primary: colors[scheme].accent } };
  return <ThemeProvider value={theme}>{children}</ThemeProvider>;
}
