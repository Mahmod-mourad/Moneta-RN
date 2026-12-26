import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { minTouchTarget, opacity } from '../tokens';
import { ChoiceRow } from './ChoiceRow';

const mark = () => screen.queryByTestId('choice-mark', { includeHiddenElements: true });

afterEach(() => {
  jest.restoreAllMocks();
});

describe.each(['ios', 'android'] as const)('on %s', (os) => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', os);
  });

  it('is a radio that says whether it is chosen', async () => {
    const onSelect = jest.fn();
    await render(<ChoiceRow label="Dark" selected={false} onSelect={onSelect} />);
    const row = screen.getByRole('radio', { name: 'Dark', checked: false });
    expect(row).toHaveStyle({ minHeight: minTouchTarget });
    await fireEvent.press(row);
    expect(onSelect).toHaveBeenCalledTimes(1);

    await screen.rerender(<ChoiceRow label="Dark" selected onSelect={onSelect} />);
    expect(screen.getByRole('radio', { name: 'Dark', checked: true })).toBeOnTheScreen();
  });

  it('shows the choice as a shape, not by colour or by a text character', async () => {
    await render(<ChoiceRow label="Dark" selected={false} onSelect={jest.fn()} />);
    expect(mark()).toBeNull();
    await screen.rerender(<ChoiceRow label="Dark" selected onSelect={jest.fn()} />);
    expect(mark()).toBeOnTheScreen();
    expect(screen.queryByText('✓')).not.toBeOnTheScreen();
  });
});

it('lets the words show through what Android draws for a touch', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await render(<ChoiceRow label="Dark" selected onSelect={jest.fn()} />);
  expect(screen.getByRole('radio', { name: 'Dark' })).toHaveProp(
    'nativeBackgroundAndroid',
    expect.objectContaining({ alpha: opacity.ripple }),
  );
});

it.each([
  ['ios', ['Dark', 'mark']],
  ['android', ['mark', 'Dark']],
] as const)('puts the mark where %s puts it', async (os, order) => {
  jest.replaceProperty(Platform, 'OS', os);
  await render(<ChoiceRow testID="row" label="Dark" selected onSelect={jest.fn()} />);
  const children = screen.getByTestId('row').children.map((child) => JSON.stringify(child));
  expect(children.map((child) => (child.includes('Dark') ? 'Dark' : 'mark'))).toEqual(order);
});
