import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { StateLayout } from './StateLayout';

const bars = { top: 0, bottom: 0 };

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<object>('react-native-safe-area-context/jest/mock'),
  SafeAreaView: 'SafeAreaView',
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 402, height: 874 }),
  useSafeAreaInsets: () => bars,
}));

it.each([
  ['a header and a tab bar above and below', { top: 171, bottom: 83 }, 620],
  ['bars that are not part of the screen', { top: 0, bottom: 0 }, 874],
])('centres in the space between %s', async (_name, insets, minHeight) => {
  Object.assign(bars, insets);
  await render(
    <StateLayout>
      <Text>Nothing here</Text>
    </StateLayout>,
  );
  // The scroll view under this Jest preset keeps the style of its content as a prop.
  const scroller = screen.getByTestId('state').parent?.parent?.props ?? {};
  expect(StyleSheet.flatten(scroller['contentContainerStyle'])).toMatchObject({
    justifyContent: 'center',
    minHeight,
  });
  expect(scroller['alwaysBounceVertical']).toBe(false);
});

it('reaches both sides of the screen, with only the words clear of a notch', async () => {
  await render(
    <StateLayout>
      <Text>Nothing here</Text>
    </StateLayout>,
  );
  expect(Object.values(screen.getByTestId('state').props['edges'] as string[]).sort()).toEqual([
    'left',
    'right',
  ]);
});
