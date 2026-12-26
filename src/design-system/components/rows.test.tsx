/** Rows, notices and icon buttons, as a person sees or hears them. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { listenToAnnouncements } from '../test-announcements';
import { colors, minTouchTarget, radius, spacing } from '../tokens';
import { AppText } from './AppText';
import { ChoiceRow } from './ChoiceRow';
import { GroupedRow } from './GroupedRow';
import { IconButton } from './IconButton';
import { Notice } from './Notice';
import { ValueRow } from './ValueRow';

afterEach(() => {
  jest.restoreAllMocks();
});

it('says a notice aloud, and offers what can be done', async () => {
  const announced = listenToAnnouncements();
  const onPress = jest.fn();
  await render(<Notice message="Saved today" action={{ title: 'Try again', onPress }} />);
  expect(announced()).toEqual(['Saved today']);
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  expect(onPress).toHaveBeenCalledTimes(1);
  await screen.rerender(<Notice message="Saved today" />);
  expect(screen.queryByRole('button')).toBeNull();
});

it('says a notice again when the next try failed too, and shows that one is running', async () => {
  const announced = listenToAnnouncements();
  const notice = (loading: boolean) => (
    <Notice message="Saved today" action={{ title: 'Try again', onPress: jest.fn(), loading }} />
  );
  await render(notice(false));
  await screen.rerender(notice(true));
  expect(screen.getByRole('button', { name: 'Try again', busy: true })).toBeOnTheScreen();
  expect(announced()).toHaveLength(1);
  await screen.rerender(notice(false));
  expect(announced()).toEqual(['Saved today', 'Saved today']);
});

it('reads a name and its value as one thing, which can grow with the text', async () => {
  await render(<ValueRow testID="row" label="Status" note="Since today" value="Booked" />);
  const row = screen.getByTestId('row');
  expect(row).toHaveProp('accessible', true);
  expect(row).toHaveTextContent('StatusSince todayBooked');
  expect(row).toHaveStyle({ minHeight: minTouchTarget, flexWrap: 'wrap' });
});

it('gives a button without words a name and room for a finger', async () => {
  const onPress = jest.fn();
  await render(<IconButton name={{ ios: 'xmark' }} label="Remove the day" onPress={onPress} />);
  const button = screen.getByRole('button', { name: 'Remove the day' });
  expect(button).toHaveStyle({ minWidth: minTouchTarget, minHeight: minTouchTarget });
  await fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);
});

it.each([
  ['ios', colors.light.accent],
  ['android', colors.light.textPrimary],
] as const)('has the colour of the buttons that %s puts in a header', async (os, tint) => {
  jest.replaceProperty(Platform, 'OS', os);
  await render(
    <IconButton name={{ ios: 'xmark', android: 'close' }} label="Close" onPress={jest.fn()} />,
  );
  expect(JSON.stringify(screen.toJSON())).toContain(JSON.stringify(tint));
});

it.each([
  { isFirst: true, isLast: false, corners: [radius.md, undefined], parts: 1 },
  { isFirst: false, isLast: false, corners: [undefined, undefined], parts: 2 },
  { isFirst: false, isLast: true, corners: [undefined, radius.md], parts: 2 },
  { isFirst: true, isLast: true, corners: [radius.md, radius.md], parts: 1 },
])(
  'draws a row of a long group with its corners and line: %j',
  async ({ corners, parts, ...at }) => {
    await render(
      <GroupedRow {...at}>
        <AppText>Row</AppText>
      </GroupedRow>,
    );
    const row = screen.toJSON();
    const [top, bottom] = corners;
    expect(row).toHaveStyle({ borderTopStartRadius: top, borderBottomStartRadius: bottom });
    expect(row?.children).toHaveLength(parts);
  },
);

// FlashList takes two heights for equal that are one pixel apart. A row with a line may not be one
// pixel taller than a row without: rows would overlap, and the row above would cover some lines.
it('gives the line of a long group no room of its own', async () => {
  await render(
    <GroupedRow isFirst={false} isLast={false}>
      <AppText>Row</AppText>
    </GroupedRow>,
  );
  const line = screen.getByTestId('row-line');
  expect(line).toHaveStyle({ position: 'absolute', top: 0, start: spacing.md, end: 0 });
});

describe.each(['ios', 'android'] as const)('one of many, on %s', (os) => {
  it('is a checkbox that says whether it is chosen', async () => {
    jest.replaceProperty(Platform, 'OS', os);
    const onSelect = jest.fn();
    await render(<ChoiceRow isOneOfMany label="Rent" selected={false} onSelect={onSelect} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Rent', checked: false }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('choice-mark')).toBeNull();
    await screen.rerender(<ChoiceRow isOneOfMany label="Rent" selected onSelect={onSelect} />);
    expect(screen.getByRole('checkbox', { name: 'Rent', checked: true })).toBeOnTheScreen();
    // The symbols of Android are drawn only on Android itself. The gallery pictures show them.
    if (os === 'ios') expect(screen.getByTestId('choice-mark')).toBeOnTheScreen();
  });
});
