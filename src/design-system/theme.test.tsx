import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ThemeProvider, useTheme } from './theme';
import { colors, themeColors } from './tokens';

it('takes the grouped backgrounds, label and separator of iOS when the phone decides', () => {
  expect(themeColors('ios', 'light', true)).toEqual({
    ...colors.light,
    background: { semantic: ['systemGroupedBackground'] },
    surface: { semantic: ['secondarySystemGroupedBackground'] },
    textPrimary: { semantic: ['label'] },
    border: { semantic: ['separator'] },
  });
});

it('keeps the brand and the colours whose contrast we tested', () => {
  const themed = themeColors('ios', 'dark', true);
  for (const role of ['accent', 'onAccent', 'danger', 'success', 'textSecondary'] as const) {
    expect(themed[role]).toBe(colors.dark[role]);
  }
});

it('uses its own pairs when the scheme is forced, because platform colours follow the phone', () => {
  expect(themeColors('ios', 'dark', false)).toBe(colors.dark);
});

it('falls back to its own pairs where the platform gives nothing', () => {
  // Under this Jest preset the Android colours of expo-router are null.
  expect(themeColors('android', 'light', true)).toEqual(colors.light);
});

it('gives a forced scheme its own pairs', async () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ThemeProvider scheme="dark">{children}</ThemeProvider>
  );
  const { result } = await renderHook(() => useTheme(), { wrapper });
  expect(result.current).toEqual({ scheme: 'dark', colors: colors.dark });
});
