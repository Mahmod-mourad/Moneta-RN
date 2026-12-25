import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { TextField } from './TextField';

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

beforeEach(() => announce.mockClear());

it('has a visible label that also names the input, and reports typing', async () => {
  const onChangeText = jest.fn();
  await render(<TextField label="Email" value="" onChangeText={onChangeText} />);
  expect(screen.getByText('Email')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@b.co');
  expect(onChangeText).toHaveBeenCalledWith('a@b.co');
});

it('shows the error as text, gives it as the hint and announces it', async () => {
  await render(<TextField label="Email" value="x" onChangeText={jest.fn()} />);
  expect(announce).not.toHaveBeenCalled();

  await screen.rerender(
    <TextField label="Email" value="x" onChangeText={jest.fn()} error="Not an address" />,
  );

  expect(screen.getByText('Not an address')).toBeOnTheScreen();
  expect(screen.getByLabelText('Email').props['accessibilityHint']).toBe('Not an address');
  expect(announce).toHaveBeenCalledWith('Not an address');
});

it('shows no error when there is none', async () => {
  await render(<TextField label="Email" value="" onChangeText={jest.fn()} />);
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  expect(screen.getByLabelText('Email').props['accessibilityHint']).toBeUndefined();
});

it('passes keyboard settings to the input', async () => {
  await render(
    <TextField label="Amount" value="" onChangeText={jest.fn()} keyboardType="decimal-pad" />,
  );
  expect(screen.getByLabelText('Amount').props['keyboardType']).toBe('decimal-pad');
});
