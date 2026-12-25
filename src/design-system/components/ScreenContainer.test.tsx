import { render, screen } from '@testing-library/react-native';
import { Keyboard, type KeyboardEvent, Text } from 'react-native';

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

const keptClear = (testID: string) => {
  const edges = screen.getByTestId(testID).props['edges'] as Record<string, string>;
  return Object.keys(edges)
    .filter((side) => edges[side] !== 'off')
    .sort();
};

it('leaves the top and the bottom to the header and the tab bar', async () => {
  await show();
  expect(keptClear('screen')).toEqual([]);
});

it('scrolls from side to side of the screen, with only the content clear of a notch', async () => {
  await show({ edges: ['top', 'left', 'right'] });
  expect(keptClear('screen')).toEqual(['top']);
  expect(keptClear('screen-scroll-content')).toEqual(['left', 'right']);
});

it('gives a list the whole width too', async () => {
  await show({ scrolls: false, edges: ['bottom', 'left', 'right'] });
  expect(keptClear('screen')).toEqual(['bottom']);
});

it('lets the scroll view of iOS make room for the keyboard', async () => {
  await show();
  expect(screen.getByTestId('screen-scroll').props['automaticallyAdjustKeyboardInsets']).toBe(true);
});

it('listens to the keyboard only while it is on screen', async () => {
  const remove = jest.fn();
  const heard: Record<string, (event: KeyboardEvent) => void> = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation((name, listener) => {
    heard[name] = listener;
    return { remove };
  });
  await show();
  expect(Object.keys(heard).sort()).toEqual(['keyboardDidHide', 'keyboardDidShow']);
  await screen.unmount();
  expect(remove).toHaveBeenCalledTimes(2);
});
