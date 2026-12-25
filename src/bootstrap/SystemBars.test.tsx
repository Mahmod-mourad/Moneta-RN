import { render, screen } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import { setDarkSystemButtons } from '@modules/moneta-device';

import { SystemBars } from './SystemBars';

it('changes the buttons of the phone when the appearance of the app changes', async () => {
  const scheme = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
  await render(<SystemBars />);
  expect(setDarkSystemButtons).toHaveBeenLastCalledWith(true);

  scheme.mockReturnValue('dark');
  await screen.rerender(<SystemBars />);
  expect(setDarkSystemButtons).toHaveBeenLastCalledWith(false);
});
