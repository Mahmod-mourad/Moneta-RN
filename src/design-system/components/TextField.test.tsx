import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';

import { KeyboardScroller, KeyboardScrollerContext } from '../keyboard-scroller';
import { themeColors } from '../tokens';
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

it('announces the same error again when the next try is wrong too', async () => {
  const wrong = (tries: number) => <TextField label="Email" error="Not an address" tries={tries} />;
  await render(wrong(1));
  await screen.rerender(wrong(1));
  expect(announce).toHaveBeenCalledTimes(1);
  await screen.rerender(wrong(2));
  expect(announce).toHaveBeenCalledTimes(2);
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

it('draws the cursor and the selection in the accent colour', async () => {
  await render(<TextField label="Email" value="" onChangeText={jest.fn()} />);
  const { accent } = themeColors(Platform.OS, 'light');
  const input = screen.getByLabelText('Email');
  expect(input.props['cursorColor']).toEqual(accent);
  expect(input.props['selectionColor']).toEqual(accent);
});

it('tells its screen when typing starts, goes on and ends, and still tells its owner', async () => {
  const setField = jest.fn();
  const show = jest.fn();
  const onFocus = jest.fn();
  const onBlur = jest.fn();
  const field = <TextField label="Email" value="" onFocus={onFocus} onBlur={onBlur} />;
  const scroller = Object.assign(new KeyboardScroller(), { setField, show });
  await render(<KeyboardScrollerContext value={scroller}>{field}</KeyboardScrollerContext>);

  await fireEvent(screen.getByLabelText('Email'), 'focus');
  expect(setField).toHaveBeenLastCalledWith(expect.anything());
  show.mockClear();
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a');
  expect(show).toHaveBeenCalledTimes(1);
  await fireEvent(screen.getByLabelText('Email'), 'blur');
  expect(setField).toHaveBeenLastCalledWith(null);
  expect([onFocus.mock.calls.length, onBlur.mock.calls.length]).toEqual([1, 1]);
});

it('is as high without text as with it, so that the form does not move', async () => {
  // Android measures an empty field without the text size of the phone. A space counts as text.
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  await render(<TextField label="Password" value="" onChangeText={jest.fn()} />);
  expect(screen.getByLabelText('Password')).toHaveProp('placeholder', ' ');
  await screen.rerender(
    <TextField label="Password" value="" onChangeText={jest.fn()} placeholder="Yours" />,
  );
  expect(screen.getByLabelText('Password')).toHaveProp('placeholder', 'Yours');
  os.restore();
});
