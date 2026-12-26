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

it('tells going away from coming back, and neither from the app switcher', () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  const [back, away] = [jest.fn(), jest.fn()];
  createPlatformPorts().onForeground(back);
  createPlatformPorts().onBackground(away);
  const say = (state: 'active' | 'inactive' | 'background') => {
    listen.mock.calls.forEach(([, change]) => {
      change(state);
    });
    return [away.mock.calls.length, back.mock.calls.length];
  };
  expect(say('inactive')).toEqual([0, 0]);
  expect(say('background')).toEqual([1, 0]);
  expect(say('active')).toEqual([1, 1]);
});

it('hears that the app is away when the person left while it was starting', () => {
  const { currentState } = AppState;
  AppState.currentState = 'background';
  const away = jest.fn();
  createPlatformPorts().onBackground(away);
  AppState.currentState = currentState;
  expect(away).toHaveBeenCalledTimes(1);
});
