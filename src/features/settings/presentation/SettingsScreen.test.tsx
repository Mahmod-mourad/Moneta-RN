import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { createFakeRepository } from '../service/fake-repository';
import { createPreferencesState } from '../service/preferences-state';
import { SettingsProvider } from './settings-context';
import { SettingsScreen, type SettingsTexts } from './SettingsScreen';

const texts: SettingsTexts = {
  languageTitle: 'Language',
  languages: { system: 'Phone language', en: 'English', ar: 'العربية' },
  appearanceTitle: 'Appearance',
  appearances: { system: 'Phone setting', light: 'Light', dark: 'Dark' },
  saveFailed: 'Your choice was not saved. Try again.',
};

async function setUp() {
  const fake = createFakeRepository();
  await render(
    <SettingsProvider settings={createPreferencesState(fake.repository)}>
      <SettingsScreen texts={texts} />
    </SettingsProvider>,
  );
  return fake;
}

const radio = (name: string, checked: boolean) => screen.getByRole('radio', { name, checked });

it('shows both choices with the current one checked', async () => {
  await setUp();
  expect(screen.getByRole('header', { name: 'Language' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Appearance' })).toBeOnTheScreen();
  expect(screen.getAllByRole('radio')).toHaveLength(6);
  expect(radio('Phone language', true)).toBeOnTheScreen();
  expect(radio('Phone setting', true)).toBeOnTheScreen();
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
});

it('saves what is pressed and moves the check', async () => {
  const fake = await setUp();
  await fireEvent.press(radio('العربية', false));
  await fireEvent.press(radio('Dark', false));
  expect(radio('العربية', true)).toBeOnTheScreen();
  expect(radio('Phone language', false)).toBeOnTheScreen();
  expect(radio('Dark', true)).toBeOnTheScreen();
  expect(fake).toMatchObject({ language: 'ar', appearance: 'dark' });
});

it('says so when the choice could not be saved', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  const fake = await setUp();
  fake.broken = true;
  await fireEvent.press(radio('English', false));
  expect(announce).toHaveBeenCalledWith(texts.saveFailed);
  expect(screen.getByRole('alert')).toHaveTextContent(texts.saveFailed);
  expect(radio('Phone language', true)).toBeOnTheScreen();
});
