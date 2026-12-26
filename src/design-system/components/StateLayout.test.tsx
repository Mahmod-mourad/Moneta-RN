import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { type EdgeInsets, SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { insetsOf } from '../test-insets';
import { StateLayout, type StateLayoutProps } from './StateLayout';

// Under Jest no native view tells the provider how large it is.
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual<object>('react-native-safe-area-context'),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 402, height: 874 }),
}));

const show = (insets: EdgeInsets, props: Partial<StateLayoutProps> = {}) =>
  render(
    <SafeAreaInsetsContext value={insets}>
      <StateLayout {...props}>
        <Text>Nothing here</Text>
      </StateLayout>
    </SafeAreaInsetsContext>,
  );
/** The scroll view. Under this Jest preset it keeps the style of its content as a prop. */
const scroller = () => screen.getByTestId('state').parent?.parent?.props ?? {};

it.each([
  ['a header and a tab bar above and below', insetsOf(171, 0, 83, 0), 620],
  ['bars that are not part of the screen', insetsOf(0, 0, 0, 0), 874],
])('centres in the space between %s', async (_name, insets, minHeight) => {
  await show(insets);
  expect(StyleSheet.flatten(scroller()['contentContainerStyle'])).toMatchObject({ minHeight });
  expect(screen.getByTestId('state')).toHaveStyle({ flexGrow: 1 });
  expect(screen.getByText('Nothing here').parent).toHaveStyle({
    flexGrow: 1,
    justifyContent: 'center',
  });
});

it('can be pulled only when there is something to ask for', async () => {
  await show(insetsOf(0, 0, 0, 0));
  expect(scroller()).toMatchObject({ alwaysBounceVertical: false });
  expect(scroller()['refreshControl']).toBeUndefined();
  const refresh = { refreshing: true, onRefresh: jest.fn() };
  await show(insetsOf(0, 0, 0, 0), { refresh });
  expect(scroller()).toMatchObject({
    alwaysBounceVertical: true,
    refreshControl: { props: refresh },
  });
});

it('has what to know about it above its words, and a tap reaches a button while typing', async () => {
  await show(insetsOf(0, 0, 0, 0), { notices: <Text>Two days old</Text> });
  expect(screen.getByTestId('state')).toHaveTextContent('Two days oldNothing here');
  expect(scroller()).toMatchObject({ keyboardShouldPersistTaps: 'handled' });
});

it('reaches both sides of the screen, with only the words clear of a notch', async () => {
  await show(insetsOf(0, 48, 0, 59));
  expect(screen.getByTestId('state')).toHaveStyle({ paddingStart: 59, paddingEnd: 48 });
});
