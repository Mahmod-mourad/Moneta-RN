import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import type { ReactNode } from 'react';

import { colors, useTheme } from '@/design-system';

/** Headers, and what shows behind a screen while it slides, in the colours of the app. */
export function NavigationTheme({ children }: { children: ReactNode }) {
  const { scheme } = useTheme();
  const { accent, background, border, danger, surface, textPrimary } = colors[scheme];
  const { fonts } = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    dark: scheme === 'dark',
    fonts,
    colors: {
      primary: accent,
      background,
      card: surface,
      text: textPrimary,
      border,
      notification: danger,
    },
  };
  return <ThemeProvider value={theme}>{children}</ThemeProvider>;
}
