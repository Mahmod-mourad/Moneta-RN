import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, StyleSheet } from 'react-native';

import { minTouchTarget, opacity } from '../tokens';
import { AppText } from './AppText';
import { PressableRow } from './PressableRow';

const onPress = jest.fn();
const styles = StyleSheet.create({ given: { flexWrap: 'wrap' } });
/** `held` is React Native's own way to draw a control as if a finger was on it. */
const show = (held = false) =>
  render(
    <PressableRow
      accessibilityRole="button"
      onPress={onPress}
      style={styles.given}
      testOnly_pressed={held}
    >
      <AppText>Rent</AppText>
    </PressableRow>,
  );
const row = () => screen.getByRole('button', { name: 'Rent' });
const surface = () => StyleSheet.flatten(row().props['style'] as object);

afterEach(() => {
  jest.restoreAllMocks();
  onPress.mockClear();
});

it('has room for a finger, keeps the look it is given and reports a press', async () => {
  await show();
  expect(row()).toHaveStyle({ minHeight: minTouchTarget, flexWrap: 'wrap' });
  await fireEvent.press(row());
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('gets darker under a finger on iOS', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  await show();
  expect(surface()).not.toHaveProperty('backgroundColor');
  await show(true);
  expect(surface()).toHaveProperty('backgroundColor');
});

it('leaves that to a ripple the words show through on Android', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await show(true);
  expect(surface()).not.toHaveProperty('backgroundColor');
  expect(row()).toHaveProp(
    'nativeBackgroundAndroid',
    expect.objectContaining({ alpha: opacity.ripple }),
  );
});
