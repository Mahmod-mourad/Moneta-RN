import { getLocales } from 'expo-localization';
import { AppState, I18nManager } from 'react-native';

import { createPlatformPorts } from './platform-ports';

jest.mock('expo-sqlite/kv-store');
jest.mock('expo-localization', () => ({ getLocales: jest.fn() }));

afterEach(() => {
  jest.restoreAllMocks();
});

it('keeps what was saved for the next launch', () => {
  createPlatformPorts().storage.set('key', 'value');
  const { storage } = createPlatformPorts();
  expect(storage.get('key')).toBe('value');
  expect(storage.get('another')).toBeNull();
});

it('gives the languages of the phone, the preferred one first', () => {
  const locales = ['ar-EG', 'en-US'].map((languageTag) => ({ languageTag }));
  jest.mocked(getLocales).mockReturnValue(locales as ReturnType<typeof getLocales>);
  expect(createPlatformPorts().phoneLanguages()).toEqual(['ar-EG', 'en-US']);
});

it.each([
  ['rtl', true],
  ['ltr', false],
] as const)('both allows and forces %s', (direction, isRtl) => {
  const allow = jest.spyOn(I18nManager, 'allowRTL').mockImplementation(() => undefined);
  const force = jest.spyOn(I18nManager, 'forceRTL').mockImplementation(() => undefined);
  createPlatformPorts().applyDirection(direction);
  expect(allow).toHaveBeenCalledWith(isRtl);
  expect(force).toHaveBeenCalledWith(isRtl);
});

it('calls back when the app comes to the front, not when it leaves', () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  const listener = jest.fn();
  createPlatformPorts().onForeground(listener);
  const change = listen.mock.calls[0]?.[1];
  change?.('background');
  change?.('inactive');
  expect(listener).not.toHaveBeenCalled();
  change?.('active');
  expect(listener).toHaveBeenCalledTimes(1);
});
