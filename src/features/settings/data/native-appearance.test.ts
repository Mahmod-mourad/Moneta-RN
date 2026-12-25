import { Appearance } from 'react-native';

import { applyNativeAppearance } from './native-appearance';

it.each([
  ['system', 'unspecified'],
  ['light', 'light'],
  ['dark', 'dark'],
] as const)('tells the platform that %s is %s', (appearance, override) => {
  const set = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => undefined);
  applyNativeAppearance(appearance);
  expect(set).toHaveBeenLastCalledWith(override);
});
