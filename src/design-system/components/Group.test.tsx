import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ThemeProvider } from '../theme';
import { colors } from '../tokens';
import { Group } from './Group';

it('shows its title as a heading above one surface', async () => {
  await render(
    <ThemeProvider scheme="light">
      <Group title="Language" testID="group">
        <Text>first</Text>
        <Text>second</Text>
      </Group>
    </ThemeProvider>,
  );
  expect(screen.getByRole('header', { name: 'Language' })).toBeOnTheScreen();
  expect(screen.getByTestId('group')).toHaveStyle({ backgroundColor: colors.light.surface });
  expect(screen.getByText('first')).toBeOnTheScreen();
  expect(screen.getByText('second')).toBeOnTheScreen();
});

it('separates rows with hairlines, one fewer than the rows', async () => {
  await render(
    <Group title="Language" testID="group">
      <Text>first</Text>
      {null}
      <Text>second</Text>
      <Text>third</Text>
    </Group>,
  );
  expect(screen.getAllByTestId('group-separator', { includeHiddenElements: true })).toHaveLength(2);
});

it('can explain itself below the rows', async () => {
  await render(
    <Group title="Language" footer="Restarts the app.">
      <Text>first</Text>
    </Group>,
  );
  expect(screen.getByText('Restarts the app.')).toBeOnTheScreen();
});
