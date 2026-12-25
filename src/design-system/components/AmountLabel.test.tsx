import { render, screen } from '@testing-library/react-native';

import { formatMoney } from '@/core/format-money';
import { Money } from '@/core/money';

import { ThemeProvider } from '../theme';
import { colors, typography } from '../tokens';
import { AmountLabel } from './AmountLabel';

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
  ['light', 500n, '€5.00', colors.light.textPrimary],
] as const)('colours by sign in %s', async (scheme, minorUnits, text, color) => {
  await render(
    <ThemeProvider scheme={scheme}>
      <AmountLabel money={Money.of(minorUnits, 'EUR')} language="en" />
    </ThemeProvider>,
  );
  expect(screen.getByText(text)).toHaveStyle({ color, fontVariant: ['tabular-nums'] });
});

it('draws the currency smaller than the number', async () => {
  await render(<AmountLabel money={Money.of(500n, 'EUR')} language="en" />);
  expect(screen.getByText('€')).toHaveStyle({ fontSize: typography.amountCurrency.fontSize });
  expect(typography.amountCurrency.fontSize).toBeLessThan(typography.amount.fontSize);
});
