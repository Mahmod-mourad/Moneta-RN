import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { minTouchTarget } from '../tokens';
import { SwitchRow, type SwitchRowProps } from './SwitchRow';

const onChange = jest.fn();
const show = (props: Partial<SwitchRowProps> = {}) =>
  render(<SwitchRow label="Lock the app" value={false} onChange={onChange} {...props} />);
const row = () => screen.getByRole('switch', { name: 'Lock the app' });
const tree = () => JSON.stringify(screen.toJSON());

afterEach(() => {
  jest.restoreAllMocks();
  onChange.mockClear();
});

describe.each(['ios', 'android'] as const)('on %s', (os) => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', os);
  });

  it('is one switch for a screen reader, with the words beside it as its name', async () => {
    await show({ value: true, testID: 'lock' });
    expect(screen.getAllByRole('switch')).toHaveLength(1);
    expect(row()).toHaveProp('testID', 'lock');
    expect(tree()).toContain(`"minHeight":${String(minTouchTarget)}`);
  });

  it('cannot be changed while it is disabled', async () => {
    await show({ disabled: true });
    expect(row()).toBeDisabled();
    await fireEvent.press(row());
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('on Android, as in the settings of the phone', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
  });

  it.each([true, false])('changes from %s with a tap anywhere on the row', async (value) => {
    await show({ value });
    expect(screen.getByRole('switch', { checked: value })).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Lock the app'));
    expect(onChange.mock.calls).toEqual([[!value]]);
  });

  it('changes once with a tap on the switch itself, which a screen reader does not see', async () => {
    await show({ value: false });
    const native = screen.getByTestId('native-switch', { includeHiddenElements: true });
    expect(native).toHaveProp('importantForAccessibility', 'no');
    await fireEvent(native, 'valueChange', true);
    expect(onChange.mock.calls).toEqual([[true]]);
  });

  it('has the accent of the app', async () => {
    await show({ value: true });
    expect(tree()).toContain('"thumbTintColor"');
  });
});

describe('on iOS, as in the settings of the phone', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
  });

  it('changes with the switch and not with the words', async () => {
    await show();
    await fireEvent.press(screen.getByText('Lock the app', { includeHiddenElements: true }));
    expect(onChange).not.toHaveBeenCalled();
    await fireEvent(row(), 'valueChange', true);
    expect(onChange.mock.calls).toEqual([[true]]);
  });
});
