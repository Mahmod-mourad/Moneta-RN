import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { minTouchTarget, themeColors } from '../tokens';
import { scheme } from '../test-scheme';
import { Card } from './Card';
import { ChoiceRow } from './ChoiceRow';
import { ScreenContainer } from './ScreenContainer';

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

it('choice row is a radio that says whether it is chosen', async () => {
  const onSelect = jest.fn();
  await render(<ChoiceRow label="Dark" selected={false} onSelect={onSelect} />);
  const row = screen.getByRole('radio', { name: 'Dark', checked: false });
  expect(row).toHaveStyle({ minHeight: minTouchTarget });
  await fireEvent.press(row);
  expect(onSelect).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('radio-dot', { includeHiddenElements: true })).toBeNull();
  await screen.rerender(<ChoiceRow label="Dark" selected onSelect={onSelect} />);
  expect(screen.getByRole('radio', { name: 'Dark', checked: true })).toBeOnTheScreen();
  // The choice is drawn as a shape, not told by colour or by a text character.
  expect(screen.getByTestId('radio-dot', { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.queryByText('✓')).not.toBeOnTheScreen();
});

it('screen container scrolls by default and lets a tap work while the keyboard is open', async () => {
  await render(
    <ScreenContainer testID="screen">
      <Text>content</Text>
    </ScreenContainer>,
  );
  expect(screen.getByText('content')).toBeOnTheScreen();
  expect(screen.getByTestId('screen-scroll').props['keyboardShouldPersistTaps']).toBe('handled');
});

it('screen container can leave scrolling to its content', async () => {
  await render(
    <ScreenContainer testID="screen" scrolls={false}>
      <Text>a list</Text>
    </ScreenContainer>,
  );
  expect(screen.getByText('a list')).toBeOnTheScreen();
  expect(screen.queryByTestId('screen-scroll')).not.toBeOnTheScreen();
});

it('leaves the top and the bottom to the header and the tab bar', async () => {
  await render(
    <ScreenContainer testID="screen">
      <Text>content</Text>
    </ScreenContainer>,
  );
  const edges = screen.getByTestId('screen').props['edges'] as Record<string, string>;
  const kept = Object.keys(edges).filter((side) => edges[side] !== 'off');
  expect(kept.sort()).toEqual(['left', 'right']);
});
