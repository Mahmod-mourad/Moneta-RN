import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createFakeRepository } from '../service/fake-repository';
import { createPreferencesState } from '../service/preferences-state';
import { SettingsProvider } from './settings-context';
import { useSettingsViewModel } from './use-settings-view-model';

async function setUp() {
  const fake = createFakeRepository();
  const state = createPreferencesState(fake.repository, jest.fn());
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SettingsProvider settings={state}>{children}</SettingsProvider>
  );
  const hook = await renderHook(() => useSettingsViewModel(), { wrapper });
  return { fake, state, ...hook };
}

/** `SettingsViewModelTests.shows and saves what was selected` in the iOS app. */
it('shows and saves what was selected', async () => {
  const { fake, result } = await setUp();
  await act(() => {
    result.current.selectLanguage('ar');
  });
  await act(() => {
    result.current.selectAppearance('dark');
  });
  expect(result.current).toMatchObject({ language: 'ar', appearance: 'dark', failedSaves: 0 });
  expect(fake.language).toBe('ar');
  expect(fake.appearance).toBe('dark');
});

it('keeps the choice and counts the failed saves, until a save works', async () => {
  const { fake, result } = await setUp();
  fake.broken = true;
  for (const failedSaves of [1, 2]) {
    await act(() => {
      result.current.selectLanguage('ar');
    });
    expect(result.current).toMatchObject({ language: 'system', failedSaves });
  }

  fake.broken = false;
  await act(() => {
    result.current.selectAppearance('light');
  });
  expect(result.current).toMatchObject({ appearance: 'light', failedSaves: 0 });
});

it('follows a change made elsewhere', async () => {
  const { state, result } = await setUp();
  await act(() => {
    state.changeLanguage('en');
  });
  expect(result.current.language).toBe('en');
});

it('saves once when the same choice is picked twice in a row', async () => {
  const { fake, result } = await setUp();
  await act(() => {
    result.current.selectLanguage('ar');
    result.current.selectLanguage('ar');
  });
  expect(fake.saves).toBe(1);
});

it('cannot be used without its provider', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  await expect(renderHook(() => useSettingsViewModel())).rejects.toThrow('SettingsProvider');
});
