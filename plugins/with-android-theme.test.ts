import { colors } from '@/design-system';

import { ACCENT } from './with-android-theme';

it('gives Android the accent of the design system', () => {
  expect(ACCENT).toEqual({ light: colors.light.accent, dark: colors.dark.accent });
});
