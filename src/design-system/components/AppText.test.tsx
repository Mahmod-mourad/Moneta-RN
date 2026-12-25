import { render, screen } from '@testing-library/react-native';

import { colors, dynamicTypeRamp, typography } from '../tokens';
import { AppText } from './AppText';

const VARIANTS = Object.keys(typography) as (keyof typeof typography)[];

it.each(VARIANTS)('%s grows with the text size of the phone, without a limit', async (variant) => {
  await render(<AppText variant={variant}>text</AppText>);
  const { props } = screen.getByText('text');
  expect(props['allowFontScaling']).not.toBe(false);
  expect(props['maxFontSizeMultiplier']).toBeUndefined();
  expect(props['numberOfLines']).toBeUndefined();
  expect(props['dynamicTypeRamp']).toBe(dynamicTypeRamp[variant]);
  expect(screen.getByText('text')).toHaveStyle({ fontSize: typography[variant].fontSize });
});

it('takes its colour from a role', async () => {
  await render(<AppText tone="danger">text</AppText>);
  expect(screen.getByText('text')).toHaveStyle({ color: colors.light.danger });
});
