import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { colors, minTouchTarget, opacity } from '../tokens';
import { Button } from './Button';

it('is a button named by its title and reports a press', async () => {
  const onPress = jest.fn();
  await render(<Button title="Send" onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('can have a name of its own for a screen reader', async () => {
  await render(<Button title="Any day" spokenAs="From: Any day" onPress={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'From: Any day' })).toHaveTextContent('Any day');
});

it('is at least one touch target high, with no fixed height to clip large text', async () => {
  await render(<Button title="Send" onPress={jest.fn()} />);
  const button = screen.getByRole('button', { name: 'Send' });
  expect(button).toHaveStyle({ minHeight: minTouchTarget });
  expect(button).not.toHaveStyle({ height: minTouchTarget });
  expect(screen.getByText('Send').props['numberOfLines']).toBeUndefined();
});

it('can stop its words from growing, for a place with a fixed height', async () => {
  await render(<Button title="Done" isInHeader onPress={jest.fn()} />);
  expect(screen.getByText('Done')).toHaveProp('maxFontSizeMultiplier', 1.353);
});

it.each([
  ['disabled', { disabled: true }],
  ['loading', { loading: true }],
])('ignores presses while %s and says so', async (_name, props) => {
  const onPress = jest.fn();
  await render(<Button title="Send" onPress={onPress} {...props} />);
  const button = screen.getByRole('button', { name: 'Send', disabled: true });
  await fireEvent.press(button);
  expect(onPress).not.toHaveBeenCalled();
});

it('is busy only while loading', async () => {
  await render(<Button title="Send" onPress={jest.fn()} loading />);
  expect(screen.getByRole('button', { name: 'Send', busy: true })).toBeOnTheScreen();
  await screen.rerender(<Button title="Send" onPress={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'Send', busy: false })).toBeOnTheScreen();
});

it.each([
  ['primary', colors.light.accent],
  ['destructive', colors.light.danger],
  ['secondary', 'transparent'],
] as const)('fills a %s button by its role', async (kind, backgroundColor) => {
  await render(<Button title="Send" kind={kind} onPress={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'Send' })).toHaveStyle({ backgroundColor });
});

it('lets the words show through what Android draws for a touch', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  await render(<Button title="Send" onPress={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'Send' })).toHaveProp(
    'nativeForegroundAndroid',
    expect.objectContaining({ alpha: opacity.ripple }),
  );
  os.restore();
});

it('can be found by a flow through its test id', async () => {
  await render(<Button title="Send" testID="send" onPress={jest.fn()} />);
  expect(screen.getByTestId('send')).toBeOnTheScreen();
});
