import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ScreenContainer } from './ScreenContainer';

const show = (props: Partial<Parameters<typeof ScreenContainer>[0]> = {}) =>
  render(
    <ScreenContainer testID="screen" {...props}>
      <Text>content</Text>
    </ScreenContainer>,
  );

afterEach(() => {
  jest.restoreAllMocks();
});

it('scrolls by default, and lets a tap work while the keyboard is open', async () => {
  await show();
  expect(screen.getByText('content')).toBeOnTheScreen();
  expect(screen.getByTestId('screen-scroll').props['keyboardShouldPersistTaps']).toBe('handled');
});

it('can leave scrolling to its content', async () => {
  await show({ scrolls: false });
  expect(screen.getByText('content')).toBeOnTheScreen();
  expect(screen.queryByTestId('screen-scroll')).not.toBeOnTheScreen();
});

it('leaves the top and the bottom to the header and the tab bar', async () => {
  await show();
  const edges = screen.getByTestId('screen').props['edges'] as Record<string, string>;
  const kept = Object.keys(edges).filter((side) => edges[side] !== 'off');
  expect(kept.sort()).toEqual(['left', 'right']);
});

it('lets the scroll view of iOS make room for the keyboard', async () => {
  await show();
  expect(screen.getByTestId('screen-scroll').props['automaticallyAdjustKeyboardInsets']).toBe(true);
});
