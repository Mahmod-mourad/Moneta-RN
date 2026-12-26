import { fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { Text } from 'react-native';

import type { Language } from '@/core/language';
import { listenToAnnouncements } from '@/design-system/test-announcements';
import { createI18n } from '@/i18n/create-i18n';

import { createFakeRepository } from '../service/fake-repository';
import { createPreferencesState } from '../service/preferences-state';
import { SettingsProvider } from './settings-context';
import { SettingsScreen, type SettingsScreenProps } from './SettingsScreen';

async function setUp(language: Language = 'en', props: SettingsScreenProps = {}) {
  const fake = createFakeRepository();
  await render(
    <I18nextProvider i18n={createI18n(language)}>
      <SettingsProvider settings={createPreferencesState(fake.repository, jest.fn())}>
        <SettingsScreen {...props} />
      </SettingsProvider>
    </I18nextProvider>,
  );
  return fake;
}

const radio = (name: string, checked: boolean) => screen.getByRole('radio', { name, checked });

const SAVE_FAILED = 'Your choice was not saved. Try again.';

it('shows both choices with the current one checked', async () => {
  await setUp();
  expect(screen.getByRole('header', { name: 'Language' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'Appearance' })).toBeOnTheScreen();
  expect(screen.getAllByRole('radio')).toHaveLength(6);
  expect(radio('Phone language', true)).toBeOnTheScreen();
  expect(radio('Phone setting', true)).toBeOnTheScreen();
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
});

it('is written in Arabic when the app is', async () => {
  await setUp('ar');
  expect(screen.getByRole('header', { name: 'اللغة' })).toBeOnTheScreen();
  expect(screen.getByRole('header', { name: 'المظهر' })).toBeOnTheScreen();
  // A language is always named in itself.
  expect(radio('English', false)).toBeOnTheScreen();
  expect(radio('العربية', false)).toBeOnTheScreen();
});

it('gives each choice a name for the UI flows that does not change with the language', async () => {
  await setUp('ar');
  for (const id of ['language-system', 'language-en', 'language-ar', 'appearance-dark']) {
    expect(screen.getByTestId(id)).toBeOnTheScreen();
  }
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

it('says so each time a choice could not be saved', async () => {
  const announced = listenToAnnouncements();
  const fake = await setUp();
  fake.broken = true;
  await fireEvent.press(radio('English', false));
  await fireEvent.press(radio('English', false));
  expect(announced()).toEqual([SAVE_FAILED, SAVE_FAILED]);
  expect(screen.getByRole('alert')).toHaveTextContent(SAVE_FAILED);
  expect(radio('Phone language', true)).toBeOnTheScreen();
});

it('shows what the caller puts below the choices', async () => {
  await setUp('en', { footer: <Text testID="extra">extra</Text> });
  expect(screen.getByTestId('extra')).toBeOnTheScreen();
});
