import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { themeColors } from '../tokens';
import { scheme } from '../test-scheme';
import { Card } from './Card';

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () =>
    jest.requireActual<typeof import('../test-scheme')>('../test-scheme').scheme.current,
}));

it('card shows its content on the surface colour of the theme', async () => {
  scheme.current = 'dark';
  await render(
    <Card testID="card">
      <Text>inside</Text>
    </Card>,
  );
  expect(screen.getByText('inside')).toBeOnTheScreen();
  expect(screen.getByTestId('card')).toHaveStyle({
    backgroundColor: themeColors('ios', 'dark').surface,
  });
  expect(screen.getByTestId('card')).not.toHaveStyle({ borderWidth: 1 });
});
