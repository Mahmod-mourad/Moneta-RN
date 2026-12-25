/** Ported from the iOS app, `SettingsTests.swift`: `LanguageUseCaseTests`. */
import { changeAppearance } from './change-appearance';
import { changeLanguage } from './change-language';
import { createFakeRepository } from './fake-repository';
import { loadPreferences } from './load-preferences';
import { createPreferencesState } from './preferences-state';

it('follows the phone when nothing was saved', () => {
  const fake = createFakeRepository();
  expect(loadPreferences(fake.repository)).toEqual({ language: 'system', appearance: 'system' });
});

it('loads the choice that was made before', () => {
  const fake = createFakeRepository();
  expect(changeLanguage(fake.repository, 'system', 'ar')).toBe('saved');
  expect(changeAppearance(fake.repository, 'system', 'dark')).toBe('saved');
  expect(loadPreferences(fake.repository)).toEqual({ language: 'ar', appearance: 'dark' });
});

it('saves nothing when the choice is the one already there', () => {
  const fake = createFakeRepository();
  expect(changeLanguage(fake.repository, 'en', 'en')).toBe('unchanged');
  expect(changeAppearance(fake.repository, 'dark', 'dark')).toBe('unchanged');
  expect(fake.saves).toBe(0);
});

it('says when the choice could not be saved', () => {
  const fake = createFakeRepository();
  fake.broken = true;
  expect(changeLanguage(fake.repository, 'system', 'ar')).toBe('failed');
  expect(changeAppearance(fake.repository, 'system', 'dark')).toBe('failed');
});

it('starts with the system choices when storage cannot be read', () => {
  const fake = createFakeRepository();
  fake.language = 'ar';
  fake.broken = true;
  expect(loadPreferences(fake.repository)).toEqual({ language: 'system', appearance: 'system' });
});

describe('preferences state', () => {
  it('applies the saved appearance when it is created', () => {
    const fake = createFakeRepository();
    fake.appearance = 'dark';
    const apply = jest.fn();
    createPreferencesState(fake.repository, apply);
    expect(apply.mock.calls).toEqual([['dark']]);
  });

  it('applies an appearance only after it was saved', () => {
    const fake = createFakeRepository();
    const apply = jest.fn();
    const state = createPreferencesState(fake.repository, apply);
    state.changeAppearance('light');
    state.changeAppearance('light');
    state.changeLanguage('ar');
    fake.broken = true;
    state.changeAppearance('dark');
    expect(apply.mock.calls).toEqual([['system'], ['light']]);
  });

  it('tells its listeners about a saved change, until they leave', () => {
    const state = createPreferencesState(createFakeRepository().repository, jest.fn());
    const listener = jest.fn();
    const leave = state.subscribe(listener);

    state.changeLanguage('ar');
    expect(state.getPreferences()).toEqual({ language: 'ar', appearance: 'system' });
    expect(listener).toHaveBeenCalledTimes(1);

    leave();
    state.changeAppearance('dark');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('gives the same object until something changes', () => {
    const state = createPreferencesState(createFakeRepository().repository, jest.fn());
    const before = state.getPreferences();
    state.changeLanguage('system');
    expect(state.getPreferences()).toBe(before);
  });

  it('keeps the old choice when saving fails, so a restart shows the same thing', () => {
    const fake = createFakeRepository();
    const state = createPreferencesState(fake.repository, jest.fn());
    const listener = jest.fn();
    state.subscribe(listener);
    fake.broken = true;

    expect(state.changeLanguage('ar')).toBe('failed');
    expect(state.getPreferences().language).toBe('system');
    expect(listener).not.toHaveBeenCalled();
  });
});
