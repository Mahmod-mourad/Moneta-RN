import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { EmptyView } from './EmptyView';
import { ErrorView } from './ErrorView';
import { LoadingView } from './LoadingView';

it('loading is one element that says what it is waiting for', async () => {
  await render(<LoadingView message="Loading accounts" />);
  expect(
    screen.getByRole('progressbar', { name: 'Loading accounts', busy: true }),
  ).toBeOnTheScreen();
  // In the layout that the empty and the failed state use, below the header of iOS.
  expect(screen.getByTestId('state').parent?.parent).toHaveProp(
    'contentInsetAdjustmentBehavior',
    'automatic',
  );
});

it('empty shows a heading and a message, and no button without an action', async () => {
  await render(<EmptyView title="No transactions" message="They appear here." />);
  expect(screen.getByRole('header', { name: 'No transactions' })).toBeOnTheScreen();
  expect(screen.getByText('They appear here.')).toBeOnTheScreen();
  expect(screen.queryByRole('button')).not.toBeOnTheScreen();
});

it('empty runs its action', async () => {
  const onPress = jest.fn();
  await render(<EmptyView title="Nothing" message="-" action={{ title: 'Add', onPress }} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('error shows what went wrong and always offers a retry', async () => {
  const onRetry = jest.fn();
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  await render(
    <ErrorView title="Could not load" message="Offline." retryLabel="Retry" onRetry={onRetry} />,
  );
  expect(screen.getByRole('header', { name: 'Could not load' })).toBeOnTheScreen();
  expect(screen.getByText('Offline.')).toBeOnTheScreen();
  expect(announce.mock.calls).toEqual([['Could not load']]);
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});
