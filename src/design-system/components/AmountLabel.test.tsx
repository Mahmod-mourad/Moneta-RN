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

// At the largest text a total is wider than the screen, and a number in two pieces is not read.
it('stays on one line and becomes smaller instead of breaking or being cut', async () => {
  await render(<AmountLabel kind="total" money={Money.of(-35469375n, 'EUR')} language="en" />);
  const amount = screen.getByText('-€354,693.75');
  expect(amount).toHaveProp('numberOfLines', 1);
  expect(amount).toHaveProp('adjustsFontSizeToFit', true);
  expect(amount).toHaveProp('minimumFontScale', 0.25);
  expect(amount).toHaveStyle({ flexShrink: 1 });
});

it('draws the currency smaller than the number', async () => {
  await render(<AmountLabel money={Money.of(500n, 'EUR')} language="en" />);
  expect(screen.getByText('€')).toHaveStyle({ fontSize: typography.amountCurrency.fontSize });
  expect(typography.amountCurrency.fontSize).toBeLessThan(typography.amount.fontSize);
});

it.each([
  ['movement', 500n, '+€5.00', { tone: 'success', size: 'total' }],
  ['movementInList', 500n, '+€5.00', { tone: 'success', size: 'rowAmount' }],
  ['movementInList', -500n, '-€5.00', { tone: 'textPrimary', size: 'rowAmount' }],
  ['movementInList', 0n, '€0.00', { tone: 'textPrimary', size: 'rowAmount' }],
  ['total', -500n, '-€5.00', { tone: 'danger', size: 'total' }],
] as const)(
  'marks what came in, not what went out: %s %s',
  async (kind, minor, text, { tone, size }) => {
    phone.current = 'light';
    await render(<AmountLabel kind={kind} money={Money.of(minor, 'EUR')} language="en" />);
    expect(screen.getByText(text)).toHaveStyle({
      color: themeColors('ios', 'light')[tone],
      fontSize: typography[size].fontSize,
    });
  },
);
