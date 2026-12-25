import { render, screen } from '@testing-library/react-native';
import {
  Platform,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { DirectionProvider, useVerticalScroll } from './direction';

function Scroller() {
  return (
    <ScrollView testID="scroller" {...useVerticalScroll({ padding: 8 })}>
      <Text>content</Text>
    </ScrollView>
  );
}

const show = (direction: 'ltr' | 'rtl') =>
  render(
    <DirectionProvider direction={direction}>
      <Scroller />
    </DirectionProvider>,
  );

const styleOf = (prop: 'style' | 'contentContainerStyle') =>
  StyleSheet.flatten(screen.getByTestId('scroller').props[prop] as StyleProp<ViewStyle>);

afterEach(() => {
  jest.restoreAllMocks();
});

it.each(['ltr', 'rtl'] as const)('lays out everything inside it %s', async (direction) => {
  await render(
    <DirectionProvider direction={direction}>
      <View testID="inside" />
    </DirectionProvider>,
  );
  expect(screen.getByTestId('inside').parent).toHaveStyle({ direction });
});

it('does not let iOS mirror a vertical scroll view, and with it the large title', async () => {
  await show('rtl');
  expect(styleOf('style')).toMatchObject({ direction: 'ltr' });
  expect(styleOf('contentContainerStyle')).toEqual({ direction: 'rtl', padding: 8 });
});

it('leaves the scroll bar on the left of an Arabic screen on Android', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await show('rtl');
  expect(styleOf('style')).toBeUndefined();
  expect(styleOf('contentContainerStyle')).toEqual({ padding: 8 });
});
