import { isDeviceLockSet } from '@modules/moneta-device';
import { render, screen } from '@testing-library/react-native';

import { PlaceholderScreen } from './PlaceholderScreen';

jest.mock('@modules/moneta-device', () => ({ isDeviceLockSet: jest.fn() }));

it.each([
  [true, 'Device lock: on'],
  [false, 'Device lock: off'],
])('shows the app name and the answer of the native module (%s)', async (isSet, text) => {
  jest.mocked(isDeviceLockSet).mockReturnValue(isSet);
  await render(<PlaceholderScreen />);
  expect(screen.getByRole('header', { name: 'Moneta' })).toBeOnTheScreen();
  expect(screen.getByText(text)).toBeOnTheScreen();
});
