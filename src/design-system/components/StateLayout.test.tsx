import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { type EdgeInsets, SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { insetsOf } from '../test-insets';
import { StateLayout } from './StateLayout';

// Under Jest no native view tells the provider how large it is.
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<object>('react-native-safe-area-context'),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 402, height: 874 }),
}));

const show = (insets: EdgeInsets) =>
  render(
    <SafeAreaInsetsContext value={insets}>
      <StateLayout>
        <Text>Nothing here</Text>
      </StateLayout>
    </SafeAreaInsetsContext>,
  );

it.each([
  ['a header and a tab bar above and below', insetsOf(171, 0, 83, 0), 620],
  ['bars that are not part of the screen', insetsOf(0, 0, 0, 0), 874],
])('centres in the space between %s', async (_name, insets, minHeight) => {
  await show(insets);
  // The scroll view under this Jest preset keeps the style of its content as a prop.
  const scroller = screen.getByTestId('state').parent?.parent?.props ?? {};
  expect(StyleSheet.flatten(scroller['contentContainerStyle'])).toMatchObject({
    justifyContent: 'center',
    minHeight,
  });
  expect(scroller['alwaysBounceVertical']).toBe(false);
});

it('reaches both sides of the screen, with only the words clear of a notch', async () => {
  await show(insetsOf(0, 48, 0, 59));
  expect(screen.getByTestId('state')).toHaveStyle({ paddingStart: 59, paddingEnd: 48 });
});
