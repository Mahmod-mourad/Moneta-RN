/** Marks, edges and sizes that a person sees or hears, as they reach the platform. */
import { render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { colors, mark, minTouchTarget } from '../tokens';
import { ChoiceRow } from './ChoiceRow';
import { Group } from './Group';
import { ScreenContainer } from './ScreenContainer';
import { TextField } from './TextField';

it('marks fields, choices and rows as the platform does', async () => {
  await render(
    <ScreenContainer testID="screen">
      <TextField testID="email" label="Email" value="" error="Wrong" />
      <Group title="Group">
        <ChoiceRow label="First" selected onSelect={jest.fn()} />
        <ChoiceRow label="Second" selected={false} onSelect={jest.fn()} />
      </Group>
    </ScreenContainer>,
  );
  expect(screen.getByTestId('screen-scroll')).toHaveStyle({ direction: 'ltr' });
  expect(screen.getByTestId('email')).toHaveStyle({
    minHeight: minTouchTarget,
    borderColor: colors.light.danger,
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Wrong');
  expect(screen.getByTestId('choice-mark')).toHaveProp('name', 'checkmark');
  expect(screen.queryByTestId('group-separator')).not.toBeOnTheScreen();
});

it('draws the checkmark as large as the text beside it', async () => {
  const { fontScale } = Dimensions.get('window');
  expect(fontScale).toBeGreaterThan(1);
  await render(<ChoiceRow label="First" selected onSelect={jest.fn()} />);
  expect(screen.getByTestId('choice-mark')).toHaveProp('size', mark.check * fontScale);
});
