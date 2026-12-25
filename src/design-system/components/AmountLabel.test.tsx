import { render, screen } from '@testing-library/react-native';

import { formatMoney } from '@/core/format-money';
import { Money } from '@/core/money';

import { colors, themeColors, typography } from '../tokens';
import { scheme as phone } from '../test-scheme';
import { AmountLabel } from './AmountLabel';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual<typeof import('../test-scheme')>('../test-scheme').scheme.current,
}));

it.each(['en', 'ar'] as const)('shows the amount as written in %s', async (language) => {
  const money = Money.of(123450n, 'EGP');
  await render(<AmountLabel money={money} language={language} />);
  // The default normalizer would trim the direction marks of the Arabic form.
  const text = formatMoney(money, language);
  expect(screen.getByText(text, { normalizer: (value) => value })).toBeOnTheScreen();
});

it.each([
  ['light', -500n, '-€5.00', colors.light.danger],
  ['dark', -500n, '-€5.00', colors.dark.danger],
  ['light', 500n, '€5.00', themeColors('ios', 'light').textPrimary],
] as const)('colours by sign in %s', async (scheme, minorUnits, text, color) => {
  phone.current = scheme;
  await render(<AmountLabel money={Money.of(minorUnits, 'EUR')} language="en" />);
  expect(screen.getByText(text)).toHaveStyle({ color, fontVariant: ['tabular-nums'] });
});

it('draws the currency smaller than the number', async () => {
  await render(<AmountLabel money={Money.of(500n, 'EUR')} language="en" />);
  expect(screen.getByText('€')).toHaveStyle({ fontSize: typography.amountCurrency.fontSize });
  expect(typography.amountCurrency.fontSize).toBeLessThan(typography.amount.fontSize);
});
