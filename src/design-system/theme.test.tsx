import { renderHook } from '@testing-library/react-native';

import { scheme } from './test-scheme';
import { useTheme } from './theme';
import { colors, themeColors } from './tokens';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => jest.requireActual<typeof import('./test-scheme')>('./test-scheme').scheme.current,
}));

it('takes the grouped backgrounds, label and separator of iOS', () => {
  expect(themeColors('ios', 'light')).toEqual({
    ...colors.light,
    background: { semantic: ['systemGroupedBackground'] },
    surface: { semantic: ['secondarySystemGroupedBackground'] },
    textPrimary: { semantic: ['label'] },
    border: { semantic: ['separator'] },
  });
});

it('keeps the brand and the colours whose contrast we tested', () => {
  const themed = themeColors('ios', 'dark');
  for (const role of ['accent', 'onAccent', 'danger', 'success', 'textSecondary'] as const) {
    expect(themed[role]).toBe(colors.dark[role]);
  }
});

it('falls back to its own pairs where the platform gives nothing', () => {
  // Under this Jest preset the Android colours of expo-router are null.
  expect(themeColors('android', 'light')).toEqual(colors.light);
});

it.each(['light', 'dark'] as const)(
  'follows the scheme of the phone, %s, which a chosen appearance also changes',
  async (current) => {
    scheme.current = current;
    const { result } = await renderHook(() => useTheme());
    expect(result.current.scheme).toBe(current);
    expect(result.current.colors.accent).toBe(colors[current].accent);
  },
);
