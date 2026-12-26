import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { listenToAnnouncements } from '../test-announcements';
import { EmptyView } from './EmptyView';
import { ErrorView } from './ErrorView';
import { LoadingView } from './LoadingView';

afterEach(() => {
  jest.useRealTimers();
});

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

it('loading is seen only when the wait is long enough to read about it', async () => {
  jest.useFakeTimers();
  await render(<LoadingView message="Loading accounts" />);
  const loading = screen.getByRole('progressbar');
  await act(() => {
    jest.advanceTimersByTime(399);
  });
  expect(loading).not.toBeVisible();
  await act(() => {
    jest.advanceTimersByTime(1);
  });
  expect(loading).toBeVisible();
});

it('empty shows a heading and a message, says them, and has no button without an action', async () => {
  const announced = listenToAnnouncements();
  await render(<EmptyView title="No transactions" message="They appear here." />);
  expect(screen.getByRole('header', { name: 'No transactions' })).toBeOnTheScreen();
  expect(screen.getByText('They appear here.')).toBeOnTheScreen();
  expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  expect(announced()).toEqual(['No transactions. They appear here.']);
});

it('empty can say more about itself, above its words', async () => {
  await render(<EmptyView title="Nothing" message="Here." notices={<Text>Two days old</Text>} />);
  expect(screen.getByTestId('state')).toHaveTextContent('Two days oldNothingHere.');
});

it('empty runs its action', async () => {
  const onPress = jest.fn();
  await render(<EmptyView title="Nothing" message="-" action={{ title: 'Add', onPress }} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Add' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('error shows what went wrong and always offers a retry', async () => {
  const onRetry = jest.fn();
  const announced = listenToAnnouncements();
  await render(
    <ErrorView title="Could not load" message="Offline." retryLabel="Retry" onRetry={onRetry} />,
  );
  expect(screen.getByRole('header', { name: 'Could not load' })).toBeOnTheScreen();
  expect(screen.getByText('Offline.')).toBeOnTheScreen();
  expect(announced()).toEqual(['Could not load. Offline.']);
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  expect(onRetry).toHaveBeenCalledTimes(1);
});
