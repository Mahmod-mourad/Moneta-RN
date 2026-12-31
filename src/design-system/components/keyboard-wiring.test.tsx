/**
 * The way from the keyboard to the scroll view, through the real `ScreenContainer` and `TextField`.
 * Only what the platform answers is made up: where things are, and when the keyboard moves.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, type KeyboardEvent, Platform, ScrollView, View } from 'react-native';

import { spacing } from '../tokens';
import { ScreenContainer } from './ScreenContainer';
import { TextField } from './TextField';

type Tell = (x: number, y: number, width: number, height: number) => void;

// Under the Jest preset every native view shares these mock functions.
const measureInWindow = (View.prototype as unknown as { measureInWindow: jest.Mock })
  .measureInWindow;
const scrollTo = (ScrollView.prototype as unknown as { scrollTo: jest.Mock }).scrollTo;

const heard: Record<string, ((event: KeyboardEvent) => void)[]> = {};
let field = { top: 500, height: 90 };
let view = { top: 100, height: 600 };

beforeEach(() => {
  field = { top: 500, height: 90 };
  view = { top: 100, height: 600 };
  scrollTo.mockClear();
  for (const name of Object.keys(heard)) heard[name] = [];
  jest.spyOn(Keyboard, 'addListener').mockImplementation((name, listener) => {
    (heard[name] ??= []).push(listener);
    return { remove: jest.fn() };
  });
  measureInWindow.mockImplementation(function (this: object, tell: Tell) {
    const place = 'scrollTo' in this ? view : field;
    tell(0, place.top, 300, place.height);
  });
});

afterEach(() => {
  measureInWindow.mockReset();
  jest.restoreAllMocks();
});

const keyboard = (name: 'keyboardDidShow' | 'keyboardDidHide', screenY = 0) =>
  act(() => {
    const event = { endCoordinates: { screenX: 0, screenY, width: 300, height: 300 } };
    heard[name]?.forEach((listener) => {
      listener(event as KeyboardEvent);
    });
  });

async function typing() {
  await render(
    <ScreenContainer testID="screen">
      <TextField testID="email" label="Email" value="" />
    </ScreenContainer>,
  );
  await fireEvent(screen.getByTestId('email'), 'focus');
}

it('follows the keyboard only while there is a field on the screen', async () => {
  const expectFollowing = (isOn: boolean) => {
    const scroll = screen.getByTestId('screen-scroll');
    expect(scroll).toHaveProp('automaticallyAdjustKeyboardInsets', isOn);
  };
  await render(<ScreenContainer testID="screen">{null}</ScreenContainer>);
  // The keyboard of the sign-in screen is still closing when Home appears.
  expectFollowing(false);
  await screen.rerender(
    <ScreenContainer testID="screen">
      <TextField testID="email" label="Email" value="" />
    </ScreenContainer>,
  );
  expectFollowing(true);
  await screen.rerender(<ScreenContainer testID="screen">{null}</ScreenContainer>);
  expectFollowing(false);
});

it('scrolls the field above the keyboard, on from where the screen is', async () => {
  await typing();
  await fireEvent.scroll(screen.getByTestId('screen-scroll'), {
    nativeEvent: { contentOffset: { y: 50 } },
  });
  await keyboard('keyboardDidShow', 550);
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 50 + 590 + spacing.sm - 550 });
});

it('looks again when the scroll view gets shorter, and when the field gets taller', async () => {
  await typing();
  expect(scrollTo).not.toHaveBeenCalled();
  view = { top: 100, height: 450 };
  await fireEvent(screen.getByTestId('screen-scroll'), 'layout');
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 590 + spacing.sm - 550 });

  scrollTo.mockClear();
  field = { top: 500, height: 120 };
  const frame = screen.getByText('Email').parent;
  if (frame === null) throw new Error('the label has no frame');
  await fireEvent(frame, 'layout');
  expect(scrollTo).toHaveBeenLastCalledWith({ y: 620 + spacing.sm - 550 });
});

it('forgets the keyboard when it closes', async () => {
  await typing();
  await keyboard('keyboardDidShow', 550);
  await keyboard('keyboardDidHide');
  scrollTo.mockClear();
  await fireEvent(screen.getByTestId('screen-scroll'), 'layout');
  expect(scrollTo).not.toHaveBeenCalled();
});

it('makes room for the keyboard on Android, counted from where the screen starts', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  field = { top: 88, height: 600 };
  await typing();
  const place = screen.getByTestId('screen').children[0] as ReturnType<typeof screen.getByTestId>;
  const room = place.children[0] as typeof place;
  await fireEvent(place, 'layout');
  await fireEvent(room, 'layout', {
    persist: jest.fn(),
    nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 600 } },
  });
  await keyboard('keyboardDidShow', 500);
  // 600 high from 88 down ends at 688, and the keyboard starts at 500.
  expect(room).toHaveStyle({ paddingBottom: 188 });
});

it('stays where it is when the only field is at the top', async () => {
  await render(
    <ScreenContainer testID="screen" followsKeyboard={false}>
      <TextField testID="question" label="Question" value="" />
    </ScreenContainer>,
  );
  const scroll = screen.getByTestId('screen-scroll');
  expect(scroll).toHaveProp('automaticallyAdjustKeyboardInsets', false);
  expect(scroll).toHaveProp('keyboardDismissMode', 'on-drag');
});
