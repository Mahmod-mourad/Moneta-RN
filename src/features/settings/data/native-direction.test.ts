import { reloadAppAsync } from 'expo';
import { I18nManager } from 'react-native';

import { createNativeDirection, restartApp } from './native-direction';

jest.mock('expo', () => ({ reloadAppAsync: jest.fn(() => Promise.resolve()) }));

it('allows and forces the same direction, so the phone language cannot override it', () => {
  const allow = jest.spyOn(I18nManager, 'allowRTL').mockImplementation(() => undefined);
  const force = jest.spyOn(I18nManager, 'forceRTL').mockImplementation(() => undefined);
  const direction = createNativeDirection(null);

  direction.setRtl(true);
  direction.setRtl(false);

  expect(allow.mock.calls).toEqual([[true], [false]]);
  expect(force.mock.calls).toEqual([[true], [false]]);
});

it('reads the direction the app is laid out in', () => {
  jest.spyOn(I18nManager, 'getConstants').mockReturnValue({
    isRTL: true,
    doLeftAndRightSwapInRTL: true,
  });
  expect(createNativeDirection(null).isRtl()).toBe(true);
});

it('restarts with the call that also works in a release build', async () => {
  await restartApp();
  expect(reloadAppAsync).toHaveBeenCalledWith('Layout direction changed');
});
